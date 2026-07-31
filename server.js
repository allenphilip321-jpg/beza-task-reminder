const express = require('express');
const cors = require('cors');
const nodemailer = require('nodemailer');

const app = express();
app.use(cors());
app.use(express.json());

const PORT = 3001;

let testAccount = null;
let transporter = null;

// Initialize Nodemailer Transporter
async function initTransporter(smtpConfig) {
  if (smtpConfig && smtpConfig.host && smtpConfig.user && smtpConfig.pass) {
    return nodemailer.createTransport({
      host: smtpConfig.host,
      port: smtpConfig.port || 587,
      secure: smtpConfig.port === 465,
      auth: {
        user: smtpConfig.user,
        pass: smtpConfig.pass
      }
    });
  }

  // Fallback to auto-created Ethereal SMTP test account for instant zero-config testing
  if (!testAccount) {
    testAccount = await nodemailer.createTestAccount();
    console.log('Created Ethereal Test Account:', testAccount.user);
  }

  return nodemailer.createTransport({
    host: 'smtp.ethereal.email',
    port: 587,
    secure: false,
    auth: {
      user: testAccount.user,
      pass: testAccount.pass
    }
  });
}

// Endpoint: Send Real Email
app.post('/api/send-email', async (req, res) => {
  try {
    const { to_email, task_title, due_date, due_time, priority, category, smtp_config } = req.body;

    if (!to_email) {
      return res.status(400).json({ success: false, message: 'Recipient email is required.' });
    }

    const mailTransporter = await initTransporter(smtp_config);

    const mailOptions = {
      from: `"Beza Task Reminder" <${smtp_config?.user || 'noreply@beza.app'}>`,
      to: to_email,
      subject: `⏰ Task Reminder: ${task_title}`,
      html: `
        <div style="font-family: Arial, sans-serif; padding: 20px; background-color: #0B0F19; color: #F9FAFB; border-radius: 12px;">
          <h2 style="color: #6366F1; margin-top: 0;">⏰ Beza Task Reminder</h2>
          <p style="font-size: 16px;">Hello!</p>
          <p style="font-size: 15px; color: #9CA3AF;">This is an automated reminder for your upcoming task:</p>
          <div style="background-color: #1F2937; border-left: 4px solid #6366F1; padding: 16px; margin: 16px 0; border-radius: 0 8px 8px 0;">
            <h3 style="margin: 0 0 8px 0; color: #F9FAFB; font-size: 18px;">${task_title}</h3>
            <p style="margin: 4px 0; color: #D1D5DB;">📅 <strong>Due Date:</strong> ${due_date} at ${due_time}</p>
            <p style="margin: 4px 0; color: #D1D5DB;">⚡ <strong>Priority:</strong> <span style="color: ${priority === 'Urgent' ? '#EF4444' : priority === 'High' ? '#F59E0B' : '#3B82F6'}; font-weight: bold;">${priority}</span></p>
            <p style="margin: 4px 0; color: #D1D5DB;">🏷️ <strong>Category:</strong> ${category || 'Work'}</p>
          </div>
          <p style="font-size: 14px; color: #6B7280; margin-bottom: 0;">Sent by Beza Task Reminder Web App</p>
        </div>
      `
    };

    const info = await mailTransporter.sendMail(mailOptions);
    const previewUrl = nodemailer.getTestMessageUrl(info);

    console.log(`Email dispatched to ${to_email}. MessageID: ${info.messageId}`);
    if (previewUrl) {
      console.log(`Preview URL: ${previewUrl}`);
    }

    return res.json({
      success: true,
      message: `Email dispatched to ${to_email}!`,
      messageId: info.messageId,
      previewUrl: previewUrl || undefined
    });
  } catch (err) {
    console.error('Failed to send email via local backend:', err);
    return res.status(500).json({
      success: false,
      message: `Local Mailer Error: ${err.message}`
    });
  }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Beza Local Email Gateway Server' });
});

app.listen(PORT, () => {
  console.log(`🚀 Beza Email Gateway Server running on http://localhost:${PORT}`);
});
