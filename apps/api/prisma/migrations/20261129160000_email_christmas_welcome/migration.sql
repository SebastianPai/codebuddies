-- Correo de bienvenida a la temporada de Navidad (1 de diciembre).
ALTER TYPE "EmailTemplateType" ADD VALUE IF NOT EXISTS 'CHRISTMAS_WELCOME';
-- Noche de velitas (7 de diciembre, Colombia).
ALTER TYPE "EmailTemplateType" ADD VALUE IF NOT EXISTS 'NOCHE_DE_VELITAS';
