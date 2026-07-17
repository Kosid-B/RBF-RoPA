import NextAuth from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import bcrypt from 'bcryptjs'
import { findUserByEmail } from '@/lib/users'

const handler = NextAuth({
  providers: [
    CredentialsProvider({
      name: 'RBF Email',
      credentials: {
        email: { label: 'อีเมล', type: 'email' },
        password: { label: 'รหัสผ่าน', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null
        const user = findUserByEmail(credentials.email)
        if (!user) return null
        const ok = await bcrypt.compare(credentials.password, user.passwordHash)
        if (!ok) return null
        return { id: user.id, email: user.email, name: user.name, role: user.role, dept: user.dept }
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.role = (user as { role?: string }).role
        token.dept = (user as { dept?: string }).dept
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as { role?: unknown; dept?: unknown }).role = token.role
        ;(session.user as { role?: unknown; dept?: unknown }).dept = token.dept
      }
      return session
    },
  },
  pages: {
    signIn: '/login',
    error: '/login',
  },
  session: { strategy: 'jwt', maxAge: 8 * 60 * 60 }, // 8 ชั่วโมง
  secret: process.env.NEXTAUTH_SECRET,
})

export { handler as GET, handler as POST }
