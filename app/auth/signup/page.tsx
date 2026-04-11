'use client'

import { useState, Suspense } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { supabase } from '@/lib/supabase'

function SignupForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const role = searchParams.get('role') || 'student'

  const [form, setForm] = useState({
    full_name: '', email: '', password: '',
    university: '', grad_year: '', department: '',
    designation: '', company_name: '', company_website: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const update = (field: string, value: string) => setForm(prev => ({ ...prev, [field]: value }))

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    setError('')

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: form.email,
      password: form.password,
      options: { data: { full_name: form.full_name } }
    })

    if (signUpError) {
      setError(signUpError.message)
      setLoading(false)
      return
    }

    const userId = data.user?.id

    if (!userId) {
      setError('Failed to get user ID. Please try again.')
      setLoading(false)
      return
    }

    await new Promise(r => setTimeout(r, 1500))

    if (role === 'student') {
      const { error: insertError } = await supabase.from('students').insert({
        id: userId,
        full_name: form.full_name,
        email: form.email,
        university: form.university,
        grad_year: parseInt(form.grad_year) || null
      })
      if (insertError) {
        setError('Account created but profile failed: ' + insertError.message)
        setLoading(false)
        return
      }
      router.push('/dashboard/student')

    } else if (role === 'faculty') {
      const { error: insertError } = await supabase.from('faculty').insert({
        id: userId,
        full_name: form.full_name,
        email: form.email,
        university: form.university,
        department: form.department,
        designation: form.designation
      })
      if (insertError) {
        setError('Account created but profile failed: ' + insertError.message)
        setLoading(false)
        return
      }
      router.push('/dashboard/faculty')

    } else {
      const { error: insertError } = await supabase.from('recruiters').insert({
        id: userId,
        full_name: form.full_name,
        email: form.email,
        company_name: form.company_name,
        company_website: form.company_website,
        role: form.designation        // ← fixed: was 'designation'
      })
      if (insertError) {
        setError('Account created but profile failed: ' + insertError.message)
        setLoading(false)
        return
      }
      router.push('/dashboard/recruiter')
    }
  }

  const inputClass = "w-full px-4 py-3 bg-black border border-green-500/30 rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-green-500"

  return (
    <main className="min-h-screen bg-black flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="bg-[#111111] border border-green-500/30 rounded-xl p-8">
          <h2 className="text-3xl font-bold text-white text-center mb-2">Create Account</h2>
          <p className="text-gray-400 text-center mb-2">Signing up as <span className="text-green-500 font-semibold capitalize">{role}</span></p>
          <div className="flex gap-2 justify-center mb-6">
            {['student', 'faculty', 'recruiter'].map(r => (
              <Link key={r} href={`/auth/signup?role=${r}`}
                className={`px-3 py-1 rounded-full text-sm capitalize transition-all ${role === r ? 'bg-green-500 text-black font-semibold' : 'border border-green-500/30 text-gray-400 hover:border-green-500'}`}>
                {r}
              </Link>
            ))}
          </div>
          {error && <p className="text-red-400 text-sm mb-4 text-center">{error}</p>}
          <form onSubmit={handleSignup} className="space-y-4">
            <input className={inputClass} placeholder="Full Name" value={form.full_name} onChange={e => update('full_name', e.target.value)} required />
            <input className={inputClass} type="email" placeholder="Email" value={form.email} onChange={e => update('email', e.target.value)} required />
            <input className={inputClass} type="password" placeholder="Password (min 6 chars)" value={form.password} onChange={e => update('password', e.target.value)} required minLength={6} />

            {role === 'student' && <>
              <input className={inputClass} placeholder="University" value={form.university} onChange={e => update('university', e.target.value)} />
              <input className={inputClass} type="number" placeholder="Graduation Year (e.g. 2026)" value={form.grad_year} onChange={e => update('grad_year', e.target.value)} />
            </>}

            {role === 'faculty' && <>
              <input className={inputClass} placeholder="University" value={form.university} onChange={e => update('university', e.target.value)} />
              <input className={inputClass} placeholder="Department" value={form.department} onChange={e => update('department', e.target.value)} />
              <select className={inputClass} value={form.designation} onChange={e => update('designation', e.target.value)}>
                <option value="">Select Designation</option>
                <option>Assistant Professor</option>
                <option>Associate Professor</option>
                <option>Professor</option>
              </select>
            </>}

            {role === 'recruiter' && <>
              <input className={inputClass} placeholder="Company Name" value={form.company_name} onChange={e => update('company_name', e.target.value)} />
              <input className={inputClass} placeholder="Company Website" value={form.company_website} onChange={e => update('company_website', e.target.value)} />
              <input className={inputClass} placeholder="Your Role/Designation" value={form.designation} onChange={e => update('designation', e.target.value)} />
            </>}

            <button type="submit" disabled={loading}
              className="w-full px-6 py-3 bg-green-500 text-black font-semibold rounded-lg hover:brightness-110 transition-all duration-200 disabled:opacity-50">
              {loading ? 'Creating account...' : 'Create Account'}
            </button>
          </form>
          <p className="text-gray-400 text-center mt-6">
            Already have an account?{' '}
            <Link href="/auth/login" className="text-green-500 hover:brightness-110">Sign in</Link>
          </p>
        </div>
      </div>
    </main>
  )
}

export default function SignupPage() {
  return <Suspense><SignupForm /></Suspense>
}