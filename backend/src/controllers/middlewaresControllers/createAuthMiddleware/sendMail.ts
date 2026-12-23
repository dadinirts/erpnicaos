const { passwordVerfication } = require('@/emailTemplate/emailVerfication');
const { Resend } = require('resend');

const sendMail = async ({
  email,
  name,
  link,
  fromEmail,
  brandName = process.env.COMPANY_NAME || 'CACAO ERP',
  subject,
}: {
  email: string;
  name: string;
  link: string;
  fromEmail: string;
  brandName?: string;
  subject?: string;
  type?: string;
  emailToken?: string;
}) => {
  const resend = new Resend(process.env.RESEND_API);
  const finalSubject = subject || `Verify your email | ${brandName}`;

  const { data } = await resend.emails.send({
    from: fromEmail,
    to: email,
    subject: finalSubject,
    html: passwordVerfication({ name, link, brandName }),
  });

  return data;
};

module.exports = sendMail;

export {};
