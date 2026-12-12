import { env as privateEnv } from '$env/dynamic/private';

function getResendConfig() {
	const apiKey = (privateEnv.RESEND_API_KEY ?? process.env.RESEND_API_KEY ?? '').trim();
	const from = (
		privateEnv.EMAIL_FROM ??
		process.env.EMAIL_FROM ??
		'IEEE SB CEK <noreply@ieee.ce-kgr.org>'
	).trim();
	const baseUrl = (
		privateEnv.BETTER_AUTH_URL ??
		process.env.BETTER_AUTH_URL ??
		'https://ieee.ce-kgr.org'
	)
		.trim()
		.replace(/\/+$/, '');

	return { apiKey, from, baseUrl };
}

export function isResendConfigured(): boolean {
	return Boolean(getResendConfig().apiKey);
}

export function escapeHtml(value: string): string {
	return value
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;')
		.replace(/"/g, '&quot;')
		.replace(/'/g, '&#39;');
}

export async function sendResendEmail(params: {
	to: string[];
	subject: string;
	html: string;
}): Promise<boolean> {
	const { apiKey, from } = getResendConfig();
	if (!apiKey || params.to.length === 0) return false;

	try {
		const res = await fetch('https://api.resend.com/emails', {
			method: 'POST',
			headers: {
				Authorization: `Bearer ${apiKey}`,
				'Content-Type': 'application/json'
			},
			body: JSON.stringify({
				from,
				to: params.to,
				subject: params.subject,
				html: params.html
			}),
			signal: AbortSignal.timeout(8000)
		});

		if (!res.ok) {
			console.error('Resend API returned non-2xx:', res.status, await res.text());
			return false;
		}
		return true;
	} catch (err) {
		console.error('Resend email request failed:', err);
		return false;
	}
}

export async function notifySuperAdminFacultyInvite(params: {
	superAdminEmails: string[];
	invitedFacultyName: string;
	invitedFacultyEmail: string;
	invitedByName: string;
	invitedByEmail: string;
}): Promise<void> {
	const { baseUrl } = getResendConfig();
	if (params.superAdminEmails.length === 0) return;

	await sendResendEmail({
		to: params.superAdminEmails,
		subject: `[IEEE CEK Security] New Faculty Approver Invited: ${params.invitedFacultyEmail}`,
		html: `
			<div style="font-family: Inter, Arial, sans-serif; color: #0B1F3A; max-width: 560px;">
				<p style="font-family: monospace; color: #00629B; font-size: 12px;">[ SECURITY ALERT // FACULTY ACCOUNT ]</p>
				<h2 style="margin: 8px 0;">New Faculty Approver Invited</h2>
				<p>A new <strong>faculty</strong> approver account was created on the IEEE SB CE KGR portal.</p>
				<ul>
					<li><strong>Faculty Name:</strong> ${escapeHtml(params.invitedFacultyName)}</li>
					<li><strong>Faculty Email:</strong> ${escapeHtml(params.invitedFacultyEmail)}</li>
					<li><strong>Invited By:</strong> ${escapeHtml(params.invitedByName)} (${escapeHtml(params.invitedByEmail)})</li>
				</ul>
				<p><a href="${escapeHtml(baseUrl)}/admin/settings" style="color: #00629B;">Review Users &amp; Roles in Super-Admin Settings →</a></p>
			</div>
		`
	});
}

export async function notifyFacultyPendingReview(params: {
	facultyEmails: string[];
	entityType: string;
	title: string;
	submittedByName: string;
	isPatch?: boolean;
	isBatch?: boolean;
	itemCount?: number;
}): Promise<void> {
	const { baseUrl } = getResendConfig();
	if (params.facultyEmails.length === 0) return;

	const kindLabel = params.isBatch
		? `Batch (${params.itemCount ?? 1} ${params.entityType} items)`
		: params.isPatch
			? `Staged Edit (${params.entityType})`
			: `New Submission (${params.entityType})`;

	await sendResendEmail({
		to: params.facultyEmails,
		subject: `[IEEE CEK Approval Needed] ${kindLabel}: ${params.title}`,
		html: `
			<div style="font-family: Inter, Arial, sans-serif; color: #0B1F3A; max-width: 560px;">
				<p style="font-family: monospace; color: #00629B; font-size: 12px;">[ FACULTY APPROVAL QUEUE // IEEE SB CE KGR ]</p>
				<h2 style="margin: 8px 0;">${escapeHtml(params.title)}</h2>
				<p><strong>${escapeHtml(params.submittedByName)}</strong> submitted <strong>${escapeHtml(kindLabel)}</strong> for your review.</p>
				<p style="margin-top: 16px;">
					<a href="${escapeHtml(baseUrl)}/admin/approvals" style="display: inline-block; background: #00629B; color: #FFFFFF; padding: 10px 18px; text-decoration: none; font-weight: 600;">
						Review in Approval Queue →
					</a>
				</p>
			</div>
		`
	});
}

export async function notifyAdminReviewOutcome(params: {
	toEmail: string;
	toName: string;
	title: string;
	entityType: string;
	decision: 'approved' | 'rejected';
	reviewerName: string;
	reviewNote?: string | null;
}): Promise<void> {
	const { baseUrl } = getResendConfig();
	if (!params.toEmail) return;

	const approved = params.decision === 'approved';
	const badgeColor = approved ? '#047857' : '#B91C1C';
	const statusWord = approved ? 'Approved &amp; Published' : 'Returned for Changes';

	await sendResendEmail({
		to: [params.toEmail],
		subject: `[IEEE CEK] ${approved ? 'Approved' : 'Returned'}: ${params.title}`,
		html: `
			<div style="font-family: Inter, Arial, sans-serif; color: #0B1F3A; max-width: 560px;">
				<p style="font-family: monospace; color: ${badgeColor}; font-size: 12px;">[ GOVERNANCE UPDATE // ${statusWord} ]</p>
				<h2 style="margin: 8px 0;">${escapeHtml(params.title)}</h2>
				<p>Hi ${escapeHtml(params.toName)}, your <strong>${escapeHtml(params.entityType)}</strong> submission was reviewed by <strong>${escapeHtml(params.reviewerName)}</strong>.</p>
				${
					params.reviewNote
						? `<blockquote style="margin: 12px 0; padding: 10px 14px; border-left: 3px solid ${badgeColor}; background: #F8FAFC;">${escapeHtml(params.reviewNote)}</blockquote>`
						: ''
				}
				<p><a href="${escapeHtml(baseUrl)}/admin" style="color: #00629B;">Open Admin Portal →</a></p>
			</div>
		`
	});
}
