import type { NextAuthOptions } from 'next-auth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { verifyPassword } from '@/lib/user-store'

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'RBF Email',
      credentials: {
        email: { label: 'อีเมล', type: 'email' },
        password: { label: 'รหัสผ่าน', type: 'password' },
      },
      async authorize(credentials) {
        if (!credentials?.email || !credentials?.password) return null
        const user = await verifyPassword(credentials.email, credentials.password)
        if (!user) return null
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
}
