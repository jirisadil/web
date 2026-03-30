import { Resend } from 'resend'

function getResend() {
  return new Resend(process.env.RESEND_API_KEY)
}

const FROM = process.env.RESEND_FROM_EMAIL || 'onboarding@onboardai.cz'
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000'

export async function sendEmployeeInvitation({
  employeeEmail,
  employeeName,
  organizationName,
  accessToken,
  inviterName,
}: {
  employeeEmail: string
  employeeName: string
  organizationName: string
  accessToken: string
  inviterName: string
}): Promise<void> {
  const onboardingUrl = `${APP_URL}/employee?token=${accessToken}`

  await getResend().emails.send({
    from: FROM,
    to: employeeEmail,
    subject: `Vítejte v ${organizationName} — váš onboarding čeká`,
    html: `
<!DOCTYPE html>
<html lang="cs">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <div style="background: #6366f1; padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0; font-size: 24px;">OnboardAI</h1>
  </div>
  <div style="background: #f8f8f8; padding: 32px; border-radius: 0 0 12px 12px;">
    <h2 style="margin: 0 0 16px;">Vítejte, ${employeeName}!</h2>
    <p style="color: #555; line-height: 1.6;">
      ${inviterName} vás pozval/a do onboardingového procesu ve firmě <strong>${organizationName}</strong>.
    </p>
    <p style="color: #555; line-height: 1.6;">
      Váš osobní AI asistent vám pomůže zorientovat se ve firemních procesech, dokumentech a pravidlech.
      Stačí kliknout na tlačítko níže a začít.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${onboardingUrl}"
         style="background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px;
                text-decoration: none; font-weight: 600; font-size: 16px; display: inline-block;">
        Zahájit onboarding →
      </a>
    </div>
    <p style="color: #999; font-size: 13px; line-height: 1.6;">
      Tento odkaz je unikátní a určený pouze pro vás. Nesdílejte ho s ostatními.
      Pokud jste tuto zprávu neočekávali, ignorujte ji.
    </p>
  </div>
</body>
</html>
    `,
  })
}

export async function sendOnboardingCompletedNotification({
  hrEmail,
  hrName,
  employeeName,
  organizationName,
}: {
  hrEmail: string
  hrName: string
  employeeName: string
  organizationName: string
}): Promise<void> {
  const dashboardUrl = `${APP_URL}/hr/employees`

  await getResend().emails.send({
    from: FROM,
    to: hrEmail,
    subject: `${employeeName} dokončil/a onboarding`,
    html: `
<!DOCTYPE html>
<html lang="cs">
<head><meta charset="utf-8"></head>
<body style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <div style="background: #6366f1; padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0;">OnboardAI</h1>
  </div>
  <div style="background: #f8f8f8; padding: 32px; border-radius: 0 0 12px 12px;">
    <h2 style="margin: 0 0 16px;">Onboarding dokončen ✓</h2>
    <p style="color: #555; line-height: 1.6;">
      Ahoj ${hrName},<br><br>
      <strong>${employeeName}</strong> právě dokončil/a všechny onboarding úkoly v ${organizationName}.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${dashboardUrl}"
         style="background: #6366f1; color: white; padding: 14px 28px; border-radius: 8px;
                text-decoration: none; font-weight: 600; display: inline-block;">
        Zobrazit dashboard →
      </a>
    </div>
  </div>
</body>
</html>
    `,
  })
}

export async function sendInactivityAlert({
  hrEmail,
  hrName,
  employeeName,
  daysSinceActive,
  organizationName,
}: {
  hrEmail: string
  hrName: string
  employeeName: string
  daysSinceActive: number
  organizationName: string
}): Promise<void> {
  const dashboardUrl = `${APP_URL}/hr/employees`

  await getResend().emails.send({
    from: FROM,
    to: hrEmail,
    subject: `${employeeName} je ${daysSinceActive} dny neaktivní`,
    html: `
<!DOCTYPE html>
<html lang="cs">
<head><meta charset="utf-8"></head>
<body style="font-family: system-ui, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; color: #1a1a1a;">
  <div style="background: #f59e0b; padding: 24px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="color: white; margin: 0;">OnboardAI — Upozornění</h1>
  </div>
  <div style="background: #f8f8f8; padding: 32px; border-radius: 0 0 12px 12px;">
    <h2 style="margin: 0 0 16px;">Nováček potřebuje pozornost</h2>
    <p style="color: #555; line-height: 1.6;">
      Ahoj ${hrName},<br><br>
      <strong>${employeeName}</strong> (${organizationName}) nebyl/a aktivní
      již <strong>${daysSinceActive} dní</strong>. Možná potřebuje pomoc s onboardingem.
    </p>
    <div style="text-align: center; margin: 32px 0;">
      <a href="${dashboardUrl}"
         style="background: #f59e0b; color: white; padding: 14px 28px; border-radius: 8px;
                text-decoration: none; font-weight: 600; display: inline-block;">
        Zobrazit dashboard →
      </a>
    </div>
  </div>
</body>
</html>
    `,
  })
}
