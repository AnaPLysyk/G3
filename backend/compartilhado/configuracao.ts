const numberFromEnv = (value: string | undefined, fallback: number) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

export const config = {
  host: process.env.API_HOST ?? (process.env.RENDER === 'true' ? '0.0.0.0' : '127.0.0.1'),
  port: numberFromEnv(process.env.PORT ?? process.env.API_PORT, 3333),
  frontendOrigin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:5173',
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN ?? '2h',
  adminName: process.env.ADMIN_NAME ?? 'Ana Paula de Lima Lysyk',
  adminEmail: process.env.ADMIN_EMAIL,
}

const localHosts = new Set(['127.0.0.1', 'localhost', '::1'])

export const isLocalDevelopment =
  process.env.NODE_ENV !== 'production' &&
  process.env.RENDER !== 'true' &&
  process.env.VERCEL !== '1' &&
  localHosts.has(config.host)

export const editorPassword = () =>
  process.env.ADMIN_PASSWORD || (isLocalDevelopment ? 'dev123' : undefined)

export const adminEmail = () =>
  config.adminEmail || (isLocalDevelopment ? 'ana@local.test' : undefined)

export const plataformaAuthConfigurada = () =>
  isLocalDevelopment || Boolean(config.jwtSecret && config.jwtSecret.length >= 32)

export const authConfigured = () => {
  const password = editorPassword()

  if (isLocalDevelopment) {
    return Boolean(password)
  }

  return Boolean(
    password &&
      password.length >= 16 &&
      config.jwtSecret &&
      config.jwtSecret.length >= 32,
  )
}
