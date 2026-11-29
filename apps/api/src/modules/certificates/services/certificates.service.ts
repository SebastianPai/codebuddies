import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ActivityType, NotificationType } from '@prisma/client';
import { randomUUID } from 'crypto';
import { CertificatesRepository } from '../repositories/certificates.repository';
import { CertificateEligibilityService } from './certificate-eligibility.service';
import { PrismaService } from '../../../prisma/prisma.service';
import { NotificationsService } from '../../notifications/notifications.service';
import { paginate } from '../../../common/dto/pagination.dto';
import { AdminAuditService } from '../../admin/services/admin-audit.service';
import { EmailService } from '../../email/email.service';

@Injectable()
export class CertificatesService {
  constructor(
    private readonly certificatesRepository: CertificatesRepository,
    private readonly certificateEligibilityService: CertificateEligibilityService,
    private readonly prisma: PrismaService,
    private readonly notificationsService: NotificationsService,
    private readonly adminAuditService: AdminAuditService,
    private readonly emailService: EmailService,
  ) {}

  listForUser(userId: string) {
    return this.certificatesRepository.findManyByUser(userId);
  }

  async getCourseStatus(userId: string, courseId: string) {
    const status = await this.certificateEligibilityService.getStatus(
      userId,
      courseId,
    );

    return {
      completed: status.completed,
      eligible: status.eligible,
      hasCertificate: status.hasCertificate,
      accessType: status.accessType,
      certificateId: status.certificateId,
    };
  }

  async issueCertificate(userId: string, courseId: string) {
    // Solo el certificado recién creado manda correo (no el que ya existía).
    let issuedNow: { id: string; verificationUrl: string | null } | null = null;
    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const status = await this.certificateEligibilityService.getStatus(
          userId,
          courseId,
          tx,
        );

        if (status.certificateId) {
          return tx.certificate.findUniqueOrThrow({
            where: { id: status.certificateId },
          });
        }

        if (!status.completed) {
          throw new BadRequestException('Course is not completed');
        }

        if (!status.eligible) {
          throw new ForbiddenException('Certificate access is required');
        }

        const verificationCode = randomUUID();

        const certificate = await tx.certificate.create({
          data: {
            certificateNumber: this.buildCertificateNumber(),
            userId,
            courseId,
            academyId: status.academyId,
            verificationCode,
            verificationUrl: this.buildVerificationUrl(verificationCode),
          },
        });

        await this.notificationsService.create({
          userId,
          type: NotificationType.CERTIFICATE_ISSUED,
          title: 'Certificate issued',
          body: 'Your CodeBuddies certificate is ready.',
          metadata: { certificateId: certificate.id, courseId },
        });

        await tx.activity.create({
          data: {
            userId,
            type: ActivityType.EARNED_CERTIFICATE,
            metadata: { certificateId: certificate.id, courseId },
          },
        });

        issuedNow = certificate;
        return certificate;
      });
      if (issuedNow) void this.sendIssuedEmail(userId, courseId, issuedNow);
      return result;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        const existing = await this.certificatesRepository.findByUserCourse({
          userId,
          courseId,
        });
        if (existing) return existing;
      }

      throw error;
    }
  }

  async verifyPublicCertificate(verificationCode: string) {
    const certificate =
      await this.certificatesRepository.findByVerificationCode(
        verificationCode,
      );

    if (!certificate) throw new NotFoundException('Certificate not found');

    return {
      certificateId: certificate.id,
      certificateNumber: certificate.certificateNumber,
      verificationCode: certificate.verificationCode,
      verificationUrl: certificate.verificationUrl,
      name: certificate.user.username,
      course: this.getCourseTitle(certificate.course),
      academy: certificate.academy?.name ?? 'CodeBuddies',
      issuedAt: certificate.issuedAt,
      revoked: certificate.revoked,
      revokedAt: certificate.revokedAt,
      revokedReason: certificate.revokedReason,
      // "valid" siempre reflejó solo "existe" — ahora también depende de que
      // no haya sido revocado (NF37): el consumidor público de este endpoint
      // (verificadores externos, LinkedIn, etc.) no debería tratar un
      // certificado revocado como legítimo aunque el número exista.
      valid: !certificate.revoked,
    };
  }

  async listAllForAdmin(page = 1, limit = 20) {
    const { items, total } = await this.certificatesRepository.findAllPaginated(
      page,
      limit,
    );
    return paginate(
      items.map((certificate) => ({
        id: certificate.id,
        certificateNumber: certificate.certificateNumber,
        verificationCode: certificate.verificationCode,
        issuedAt: certificate.issuedAt,
        revoked: certificate.revoked,
        revokedAt: certificate.revokedAt,
        revokedReason: certificate.revokedReason,
        user: certificate.user,
        academy: certificate.academy?.name ?? 'CodeBuddies',
        course: this.getCourseTitle(certificate.course),
      })),
      total,
      page,
      limit,
    );
  }

  async revokeCertificate(id: string, reason: string | undefined, adminId?: string) {
    const certificate = await this.certificatesRepository.findById(id);
    if (!certificate) throw new NotFoundException('Certificate not found');
    const revoked = await this.certificatesRepository.revoke(id, reason);
    if (adminId) {
      await this.adminAuditService.logStandalone({
        adminId,
        action: 'REVOKE_CERTIFICATE',
        targetUserId: certificate.userId,
        targetType: 'Certificate',
        targetId: id,
        metadata: { certificateNumber: certificate.certificateNumber, reason },
      });
    }
    return revoked;
  }

  async restoreCertificate(id: string, adminId?: string) {
    const certificate = await this.certificatesRepository.findById(id);
    if (!certificate) throw new NotFoundException('Certificate not found');
    const restored = await this.certificatesRepository.restore(id);
    if (adminId) {
      await this.adminAuditService.logStandalone({
        adminId,
        action: 'RESTORE_CERTIFICATE',
        targetUserId: certificate.userId,
        targetType: 'Certificate',
        targetId: id,
        metadata: { certificateNumber: certificate.certificateNumber },
      });
    }
    return restored;
  }

  private buildCertificateNumber() {
    const year = new Date().getFullYear();
    return `CB-${year}-${randomUUID().slice(0, 8).toUpperCase()}`;
  }

  private buildVerificationUrl(verificationCode: string) {
    // Dominio y ruta reales de la web (app/(site)/verify/[verificationCode]).
    // Antes el default era https://codebuddies.app/certificates/verify: otro
    // dominio y una ruta que no existe, así que todo QR/enlace de
    // verificación emitido quedaba roto (ver la migración
    // 20260926010000_fix_certificate_verification_url).
    const baseUrl = (
      process.env.CERTIFICATE_VERIFICATION_BASE_URL ??
      'https://codebuddies.tech/verify'
    ).replace(/\/$/, '');

    return `${baseUrl}/${verificationCode}`;
  }

  // Correo "tu certificado está listo" (template CERTIFICATE_ISSUED). Fuera
  // de la transacción y sin bloquear: si el correo falla, el certificado
  // igual queda emitido.
  private async sendIssuedEmail(
    userId: string,
    courseId: string,
    certificate: { id: string; verificationUrl: string | null },
  ) {
    try {
      const [user, course] = await Promise.all([
        this.prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, email: true, username: true },
        }),
        this.prisma.course.findUnique({
          where: { id: courseId },
          select: { translations: { select: { title: true, language: { select: { code: true } } } } },
        }),
      ]);
      if (!user || !course) return;
      await this.emailService.sendCertificateIssuedEmail(user, {
        courseTitle: this.getCourseTitle(course),
        certificateUrl: certificate.verificationUrl ?? `https://codebuddies.tech/certificates/${certificate.id}`,
      });
    } catch {
      // El correo es un extra: nunca rompe la emisión.
    }
  }

  private getCourseTitle(course: {
    translations: Array<{ title: string; language: { code: string } }>;
  }) {
    return (
      course.translations.find(
        (translation) => translation.language.code === 'es',
      )?.title ??
      course.translations[0]?.title ??
      'Untitled course'
    );
  }
}
