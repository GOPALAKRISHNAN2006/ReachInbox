import nodemailer from 'nodemailer';
import { Sender } from '@prisma/client';
import { CONFIG } from '../../config/config';
import { logger } from '../../utils/logger';

export interface SendEmailResult {
  messageId: string;
  previewUrl: string | false;
}

export class EtherealService {
  private testAccount: nodemailer.TestAccount | null = null;

  async sendEmail(
    sender: Sender,
    recipient: string,
    subject: string,
    body: string,
    attachments: any[] = []
  ): Promise<SendEmailResult> {
    let host = sender.smtpHost || CONFIG.ETHEREAL_HOST;
    let port = sender.smtpPort || CONFIG.ETHEREAL_PORT;
    let user = sender.smtpUser || CONFIG.ETHEREAL_USER;
    let pass = sender.smtpPassword || CONFIG.ETHEREAL_PASSWORD;

    if (!user || !pass) {
      if (!this.testAccount) {
        logger.info('Generating Ethereal test account...');
        this.testAccount = await nodemailer.createTestAccount();
        logger.info(`Generated Ethereal user: ${this.testAccount.user}`);
      }
      host = 'smtp.ethereal.email';
      port = 587;
      user = this.testAccount.user;
      pass = this.testAccount.pass;
    }

    logger.info(`Sending email from ${sender.email} to ${recipient} using ${host}:${port}`);

    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: {
        user,
        pass
      }
    });

    const nodemailerAttachments = attachments.map(a => ({
      filename: a.filename,
      path: a.path
    }));

    const info = await transporter.sendMail({
      from: `"${sender.displayName}" <${sender.email}>`,
      to: recipient,
      subject,
      html: body,
      attachments: nodemailerAttachments
    });

    const previewUrl = nodemailer.getTestMessageUrl(info);

    return {
      messageId: info.messageId,
      previewUrl: previewUrl || false
    };
  }
}

export const etherealService = new EtherealService();
