import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';
import type { EnvConfig } from '../config/env.schema.js';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly from: string;
  private readonly appUrl: string;

  constructor(config: ConfigService<EnvConfig, true>) {
    const host = config.get('SMTP_HOST', { infer: true });
    const port = config.get('SMTP_PORT', { infer: true });
    const user = config.get('SMTP_USER', { infer: true });
    const pass = config.get('SMTP_PASS', { infer: true });
    this.from = config.get('SMTP_FROM', { infer: true });
    this.appUrl = config.get('APP_URL', { infer: true });

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: user ? { user, pass } : undefined,
    });
  }

  async sendVerificationEmail(to: string, name: string, token: string): Promise<void> {
    const verifyUrl = `${this.appUrl}/api/auth/verify-email?token=${encodeURIComponent(token)}`;
    await this.safeSend({
      to,
      subject: 'Verify your GeoPulse account',
      html: `<p>Hi ${escapeHtml(name)},</p><p>Verify your email using token: <b>${escapeHtml(token)}</b></p><p>Or open: <a href="${verifyUrl}">${verifyUrl}</a></p>`,
    });
  }

  async sendPasswordResetEmail(to: string, name: string, token: string): Promise<void> {
    await this.safeSend({
      to,
      subject: 'Reset your GeoPulse password',
      html: `<p>Hi ${escapeHtml(name)},</p><p>Your password reset token is: <b>${escapeHtml(token)}</b></p><p>It expires in 1 hour.</p>`,
    });
  }

  async sendAlertEmail(
    to: string,
    deviceName: string,
    imei: string,
    alertType: string,
    message: string,
    lat?: number | null,
    lon?: number | null,
  ): Promise<void> {
    const mapLink =
      lat != null && lon != null ? `<p><a href="https://maps.google.com/?q=${lat},${lon}">View on Map</a></p>` : '';
    await this.safeSend({
      to,
      subject: `[GeoPulse Alert] ${alertType.toUpperCase()} — ${deviceName}`,
      html: `<p><b>Device:</b> ${escapeHtml(deviceName)} (${escapeHtml(imei)})</p><p><b>Alert:</b> ${escapeHtml(message)}</p>${mapLink}`,
    });
  }

  async sendShareInviteEmail(to: string, deviceName: string, shareUrl: string): Promise<void> {
    await this.safeSend({
      to,
      subject: `Live GPS tracking shared with you: ${deviceName}`,
      html: `<p>You have been granted live tracking access to <b>${escapeHtml(deviceName)}</b>.</p><p><a href="${shareUrl}">${shareUrl}</a></p>`,
    });
  }

  async sendTestEmail(to: string, subject: string, body: string): Promise<void> {
    await this.safeSend({ to, subject, html: `<p>${escapeHtml(body)}</p>` });
  }

  private async safeSend(opts: { to: string; subject: string; html: string }): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.from, ...opts });
    } catch (err) {
      this.logger.warn('Failed to send email', { to: opts.to, subject: opts.subject, error: String(err) });
    }
  }
}

function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
