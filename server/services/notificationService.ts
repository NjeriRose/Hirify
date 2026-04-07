import twilio from 'twilio';
import sgMail from '@sendgrid/mail';
import dotenv from 'dotenv';

dotenv.config();

const accountSid = process.env.TWILIO_ACCOUNT_SID;
const authToken = process.env.TWILIO_AUTH_TOKEN;
const whatsappNumber = process.env.TWILIO_WHATSAPP_NUMBER;
const sendgridApiKey = process.env.SENDGRID_API_KEY;
const fromEmail = process.env.FROM_EMAIL || 'noreply@autojobai.com';

const client = twilio(accountSid, authToken);
if (sendgridApiKey) {
  sgMail.setApiKey(sendgridApiKey);
}

/**
 * Sends an email notification using SendGrid.
 * @param {string} to - The recipient's email address.
 * @param {string} subject - The email subject.
 * @param {string} text - The email body in plain text.
 * @param {string} html - The email body in HTML format.
 */
export async function sendEmailNotification(to: string, subject: string, text: string, html?: string) {
  if (!sendgridApiKey) {
    console.error('SendGrid API key missing in environment variables.');
    return { success: false, error: 'SendGrid configuration missing' };
  }

  try {
    const msg = {
      to,
      from: fromEmail,
      subject,
      text,
      html: html || text,
    };

    await sgMail.send(msg);
    console.log(`Email notification sent successfully to ${to}`);
    return { success: true };
  } catch (error) {
    console.error('Error sending email notification via SendGrid:', error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}

/**
 * Sends a WhatsApp notification using Twilio.
 * @param {string} userPhone - The user's phone number in E.164 format (e.g., +1234567890).
 * @param {string} message - The message content.
 */
export async function sendWhatsAppNotification(userPhone: string, message: string) {
  if (!accountSid || !authToken || !whatsappNumber) {
    console.error('Twilio credentials or WhatsApp number missing in environment variables.');
    return { success: false, error: 'Twilio configuration missing' };
  }

  try {
    const result = await client.messages.create({
      from: `whatsapp:${whatsappNumber}`,
      to: `whatsapp:${userPhone}`,
      body: message,
    });

    console.log(`WhatsApp notification sent successfully: ${result.sid}`);
    return { success: true, sid: result.sid };
  } catch (error) {
    console.error('Error sending WhatsApp notification via Twilio:', error);
    return { success: false, error: error instanceof Error ? error.message : String(error) };
  }
}
