import { eq } from 'drizzle-orm';
import { hashPassword } from 'better-auth/crypto';
import { db, hasDatabaseUrl, pool } from './index';
import { account, committeeYears, siteSettings, societies, user } from './schema';

async function main(): Promise<void> {
	if (!hasDatabaseUrl()) {
		throw new Error(
			'DATABASE_URL is not configured. Copy .env.example to .env and set DATABASE_URL before running db:seed.'
		);
	}

	const adminEmail = process.env.SEED_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
	const adminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD?.trim();

	if (!adminEmail || !adminPassword) {
		throw new Error(
			'SEED_SUPER_ADMIN_EMAIL and SEED_SUPER_ADMIN_PASSWORD must be set in .env before running db:seed.'
		);
	}

	if (adminPassword.length < 8) {
		throw new Error('SEED_SUPER_ADMIN_PASSWORD must be at least 8 characters long.');
	}

	await db
		.insert(siteSettings)
		.values({
			id: 'default',
			branchName: 'IEEE SB CE KGR',
			foundingYear: 2015,
			joinIeeeUrl: 'https://www.ieee.org/membership/join/index.html',
			contactEmail: 'sb.cek@ieee.org',
			baselineMembers: 200,
			baselineEvents: 50,
			baselineAwards: 15
		})
		.onConflictDoNothing();

	const initialSocieties = [
		{
			id: 'soc_sb',
			slug: 'sb',
			name: 'IEEE Student Branch CE Kidangoor',
			shortCode: 'SB',
			accentColor: '#00629B',
			bgStyle: 'dot_matrix' as const,
			pyramidTier: 1,
			description:
				'Official IEEE Student Branch at College of Engineering Kidangoor (Est. 2015), advancing technology for humanity.',
			sortOrder: 1
		},
		{
			id: 'soc_cs',
			slug: 'cs',
			name: 'IEEE Computer Society SBC CEK',
			shortCode: 'CS',
			accentColor: '#B45309',
			bgStyle: 'svg_blueprint' as const,
			pyramidTier: 1,
			description:
				'Student Branch Chapter focused on software engineering, algorithms, systems, and developer communities.',
			sortOrder: 2
		},
		{
			id: 'soc_wie',
			slug: 'wie',
			name: 'IEEE Women in Engineering AG CEK',
			shortCode: 'WIE',
			accentColor: '#7C3AED',
			bgStyle: 'dot_matrix' as const,
			pyramidTier: 1,
			description:
				'Affinity Group championing women engineers, technical mentorship, and inclusive leadership.',
			sortOrder: 3
		}
	];

	for (const soc of initialSocieties) {
		await db.insert(societies).values(soc).onConflictDoNothing();
	}

	const initialYears = [
		{ id: 'year_2026_27', label: '2026-27', isCurrent: true, sortOrder: 1 },
		{ id: 'year_2025_26', label: '2025-26', isCurrent: false, sortOrder: 2 },
		{ id: 'year_2024_25', label: '2024-25', isCurrent: false, sortOrder: 3 }
	];

	for (const year of initialYears) {
		await db.insert(committeeYears).values(year).onConflictDoNothing();
	}

	const existingAdmin = await db
		.select({ id: user.id, role: user.role })
		.from(user)
		.where(eq(user.email, adminEmail))
		.limit(1);

	if (existingAdmin.length === 0) {
		const userId = crypto.randomUUID();
		const passwordHash = await hashPassword(adminPassword);

		await db.transaction(async (tx) => {
			await tx.insert(user).values({
				id: userId,
				name: 'Branch Super Admin',
				email: adminEmail,
				emailVerified: true,
				role: 'super_admin'
			});

			await tx.insert(account).values({
				id: crypto.randomUUID(),
				accountId: userId,
				providerId: 'credential',
				userId,
				password: passwordHash
			});
		});

		console.log(`Seeded initial super_admin account: ${adminEmail}`);
	} else {
		console.log(`Super admin account already exists: ${adminEmail}`);
	}

	console.log('Seed completed: Est. 2015 site_settings, SB/CS/WIE societies, committee years.');
}

main()
	.catch((error) => {
		console.error('Seed failed:', error);
		process.exitCode = 1;
	})
	.finally(async () => {
		await pool?.end();
	});
