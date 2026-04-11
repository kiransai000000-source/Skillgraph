'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface Student {
  id: string
  full_name: string
  email: string
  university: string
  grad_year: number | null
  github_url: string | null
  linkedin_url: string | null
  trust_score: number
}

const navLinks = [
  { name: 'Dashboard', href: '/dashboard/student' },
  { name: 'My Projects', href: '/dashboard/student/projects' },
  { name: 'My Skills', href: '/dashboard/student/skills' },
  { name: 'Profile', href: '/dashboard/student/profile' },
]

export default function StudentProfilePage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [student, setStudent] = useState<Student | null>(null)
  const [form, setForm] = useState({
    full_name: '',
    university: '',
    grad_year: '',
    github_url: '',
    linkedin_url: '',
  })
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const { data } = await supabase
        .from('students')
        .select('*')
        .eq('id', user.id)
        .single()

      if (data) {
        setStudent(data)
        setForm({
          full_name: data.full_name || '',
          university: data.university || '',
          grad_year: data.grad_year?.toString() || '',
          github_url: data.github_url || '',
          linkedin_url: data.linkedin_url || '',
        })
      }
      setLoading(false)
    }
    fetchData()
  }, [router])

  const handleSave = async () => {
    if (!student) return
    setSaving(true)
    const { error } = await supabase
      .from('students')
      .update({
        full_name: form.full_name,
        university: form.university,
        grad_year: parseInt(form.grad_year) || null,
        github_url: form.github_url || null,
        linkedin_url: form.linkedin_url || null,
      })
      .eq('id', student.id)

    if (error) showToast(error.message, 'error')
    else showToast('Profile updated successfully!', 'success')
    setSaving(false)
  }

  const inputClass = "w-full px-4 py-3 bg-black border border-[#222] rounded-lg text-white placeholder-gray-600 focus:outline-none focus:border-green-500 transition-colors text-sm"

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-black">
      {/* Toast */}
      {toast && (
        <div className={`fixed top-5 right-5 z-50 px-4 py-3 rounded-xl border text-sm font-medium ${
          toast.type === 'success'
            ? 'bg-green-500/10 border-green-500/30 text-green-400'
            : 'bg-red-500/10 border-red-500/30 text-red-400'
        }`}>
          {toast.message}
        </div>
      )}

      {/* Sidebar */}
      <aside className="fixed left-0 top-0 flex h-full w-60 flex-col border-r border-[#222] bg-black">
        <div className="p-6">
          <h1 className="text-2xl font-bold text-green-500">SkillGraph</h1>
        </div>
        <nav className="flex-1 px-4">
          {navLinks.map((link) => (
            <Link key={link.name} href={link.href}
              className={`mb-2 block rounded-lg px-4 py-3 text-sm font-medium transition-colors ${
                link.href === '/dashboard/student/profile'
                  ? 'bg-green-500/10 text-green-500'
                  : 'text-gray-400 hover:bg-[#111] hover:text-white'
              }`}>
              {link.name}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-[#222]">
          <button
            onClick={async () => { await supabase.auth.signOut(); router.push('/auth/login') }}
            className="text-xs text-red-400 hover:text-red-300 transition-colors">
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="ml-60 flex-1 p-8 max-w-3xl">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white">My Profile</h2>
          <p className="text-gray-400 mt-1">Update your personal information</p>
        </div>

        {/* Trust Score Banner */}
        <div className="mb-8 rounded-xl bg-[#111] border border-[#222] p-6 flex items-center justify-between">
          <div>
            <p className="text-gray-400 text-sm mb-1">Your Trust Score</p>
            <p className="text-4xl font-bold text-green-500">{student?.trust_score ?? 0}<span className="text-xl text-gray-500">/100</span></p>
            <p className="text-gray-500 text-xs mt-1">Increases as faculty verify your skills</p>
          </div>
          <div className="w-24 h-24 rounded-full border-4 border-green-500/30 flex items-center justify-center">
            <span className="text-3xl font-bold text-green-500">{student?.trust_score ?? 0}</span>
          </div>
        </div>

        {/* Form */}
        <div className="rounded-xl bg-[#111] border border-[#222] p-6 space-y-5">
          <div>
            <label className="block text-sm text-gray-400 mb-2">Full Name</label>
            <input className={inputClass} value={form.full_name}
              onChange={e => setForm(p => ({ ...p, full_name: e.target.value }))}
              placeholder="Your full name" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Email</label>
            <input className={`${inputClass} opacity-50 cursor-not-allowed`}
              value={student?.email || ''} disabled />
            <p className="text-xs text-gray-600 mt-1">Email cannot be changed</p>
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">University</label>
            <input className={inputClass} value={form.university}
              onChange={e => setForm(p => ({ ...p, university: e.target.value }))}
              placeholder="Your university" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">Graduation Year</label>
            <input className={inputClass} type="number" value={form.grad_year}
              onChange={e => setForm(p => ({ ...p, grad_year: e.target.value }))}
              placeholder="e.g. 2026" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">GitHub URL</label>
            <input className={inputClass} value={form.github_url}
              onChange={e => setForm(p => ({ ...p, github_url: e.target.value }))}
              placeholder="https://github.com/yourusername" />
          </div>
          <div>
            <label className="block text-sm text-gray-400 mb-2">LinkedIn URL</label>
            <input className={inputClass} value={form.linkedin_url}
              onChange={e => setForm(p => ({ ...p, linkedin_url: e.target.value }))}
              placeholder="https://linkedin.com/in/yourusername" />
          </div>

          <button onClick={handleSave} disabled={saving}
            className="w-full py-3 bg-green-500 text-black font-semibold rounded-lg hover:brightness-110 transition-all disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </main>
    </div>
  )
}