import {
  Controller,
  Post,
  Patch,
  Body,
  Req,
  Get,
  UseGuards,
  Res,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { IdentityService } from './identity.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ForgotPasswordDto, ResetPasswordDto } from './dto/password-reset.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UpdateUsernameDto } from './dto/update-username.dto';
import { JwtAuthGuard } from './guards/jwt.guard';
import { RolesGuard } from './guards/roles.guard';
import { Roles } from './decorators/roles.decorator';
import type express from 'express'; // sólo se usa como tipo; 'express' no es una dependencia instalada

@Controller('identity')
export class IdentityController {
  constructor(private readonly identityService: IdentityService) {}

  // Límite más estricto que el default global (120/min): register/login son
  // el blanco típico de fuerza bruta/credential stuffing.
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('register')
  register(@Body() dto: RegisterDto) {
    return this.identityService.register(dto);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('login')
  async login(
    @Body() dto: LoginDto,
    @Res({ passthrough: true }) res: express.Response,
  ) {
    const authResponse = await this.identityService.login(dto);

    res.cookie('access_token', authResponse.access_token, {
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      httpOnly: true,
      path: '/',
      maxAge: 1000 * 60 * 60 * 24, // 1 día
    });

    // El JWT también viaja en el body de la respuesta (authResponse.access_token) para que
    // el frontend lo guarde en localStorage cuando lo necesite fuera de este origen —
    // no se expone una segunda cookie legible por JS sólo para ese propósito.
    return authResponse;
  }

  // Estricto: cada pedido manda un correo.
  @Throttle({ default: { limit: 3, ttl: 60_000 } })
  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.identityService.requestPasswordReset(dto.email);
  }

  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto) {
    return this.identityService.resetPassword(dto.token, dto.password);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  getProfile(@Req() req: { user: { userId: string } }) {
    return this.identityService.getProfile(req.user.userId);
  }

  @Post('legal/accept')
  @UseGuards(JwtAuthGuard)
  acceptLegal(@Req() req: { user: { userId: string } }) {
    return this.identityService.acceptLegal(req.user.userId);
  }

  @Patch('profile')
  @UseGuards(JwtAuthGuard)
  updateProfile(
    @Req() req: { user: { userId: string } },
    @Body() dto: UpdateProfileDto,
  ) {
    return this.identityService.updateProfile(req.user.userId, dto);
  }

  @Patch('username')
  @UseGuards(JwtAuthGuard)
  updateUsername(
    @Req() req: { user: { userId: string } },
    @Body() dto: UpdateUsernameDto,
  ) {
    return this.identityService.updateUsername(req.user.userId, dto.username);
  }

  @Get('admin')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('ADMIN')
  getAdminStuff() {
    return { secret: 'solo admins' };
  }
}
