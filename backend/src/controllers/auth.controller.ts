import { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { asyncHandler } from '../utils/asyncHandler';
import { audit } from '../middleware/audit';

export const login = asyncHandler(async (req: Request, res: Response) => {
  const { email, password } = req.body;
  const result = await authService.login(email, password);
  res.json({ success: true, data: result });
});

export const me = asyncHandler(async (req: Request, res: Response) => {
  const user = await authService.me(req.user!.id);
  res.json({ success: true, data: user });
});

export const logout = asyncHandler(async (req: Request, res: Response) => {
  await audit(req, { action: 'LOGOUT', entity: 'User', entityId: req.user?.id });
  res.json({ success: true, message: 'Sesión cerrada' });
});

export const forgotPassword = asyncHandler(async (req: Request, res: Response) => {
  const result = await authService.forgotPassword(req.body.email);
  res.json({
    success: true,
    message: 'Si el correo está registrado, recibirá un enlace de recuperación.',
    data: result.devToken ? { devToken: result.devToken } : undefined,
  });
});

export const resetPassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.resetPassword(req.body.token, req.body.password);
  res.json({ success: true, message: 'Contraseña actualizada. Ya puede iniciar sesión.' });
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await authService.changePassword(req.user!.id, req.body.currentPassword, req.body.newPassword);
  await audit(req, { action: 'CHANGE_PASSWORD', entity: 'User', entityId: req.user!.id });
  res.json({ success: true, message: 'Contraseña actualizada' });
});
