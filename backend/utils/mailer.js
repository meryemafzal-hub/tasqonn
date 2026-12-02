const nodemailer = require("nodemailer");

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

async function sendOtpEmail(to, code, purpose) {
  let subject = "TasqOn — Verify Your Email";
  let text = `Your TasqOn signup verification code is: ${code}\n\nThis code expires in 10 minutes.`;

  if (purpose === "RESET_PASSWORD") {
    subject = "TasqOn — Password Reset OTP";
    text = `Your TasqOn password reset code is: ${code}\n\nThis code expires in 10 minutes.`;
  } else if (purpose === "LOGIN_2FA") {
    subject = "TasqOn — Two-Factor Login Code";
    text = `Your TasqOn 2FA login verification code is: ${code}\n\nThis code expires in 10 minutes.`;
  }

  await transporter.sendMail({
    from: `"TasqOn" <${process.env.EMAIL_USER}>`,
    to,
    subject,
    text,
  });
}

module.exports = { sendOtpEmail };
