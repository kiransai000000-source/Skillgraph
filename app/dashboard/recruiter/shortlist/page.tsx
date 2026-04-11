'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface ShortlistedStudent {
  student_id: string
  created_at: string
  students: {
    id: string
    full_name: string
    university: string
    trust_score: number
    github_url: string | null
    grad_year: number | null
  }
}

const navLinks = [
  { name: 'Dashboard', href: '/dashboard/recruiter' },
  { name: 'Search Talent', href: '/dashboard/recruiter/search' },
  { name: 'My Shortlist', href: '/dashboard/recruiter/shortlist' },
]

export default function RecruiterShortlistPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [shortlist, setShortlist] = useState<ShortlistedStudent[]>([])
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
        .from('shortlists')
        .select('*, students(*)')
        .eq('recruiter_id', user.id)
        .order('created_at', { ascending: false })

      setShortlist((data as ShortlistedStudent[]) || [])
      setLoading(false)
    }
    fetchData()
  }, [router])

  const handleRemove = async (studentId: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    await supabase.from('shortlists').delete()
      .eq('recruiter_id', user.id).eq('student_id', studentId)

    setShortlist(prev => prev.filter(s => s.student_id !== studentId))
    showToast('Removed from shortlist', 'error')
  }

  const getTrustColor = (score: number) => {
    if (score >= 80) return 'text-green-400'
    if (score >= 50) return 'text-yellow-400'
    if (score >= 25) return 'text-orange-400'
    return 'text-gray-400'
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
      </div>
    )
  }

  return (
    <div className="flex min-h-screen bg-black">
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
                link.href === '/dashboard/recruiter/shortlist'
                  ? 'bg-green-500/10 text-green-500'
                  : 'text-gray-400 hover:bg-[#111] hover:text-white'
              }`}>
              {link.name}
            </Link>
          ))}
        </nav>
      </aside>

      <main className="ml-60 flex-1 p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white">My Shortlist</h2>
          <p className="text-gray-400 mt-1">{shortlist.length} candidate{shortlist.length !== 1 ? 's' : ''} saved</p>
        </div>

        {shortlist.length === 0 ? (
          <div className="flex h-60 flex-col items-center justify-center gap-4 rounded-2xl border border-dashed border-[#222]">
            <p className="text-gray-500">No candidates shortlisted yet.</p>
            <Link href="/dashboard/recruiter/search"
              className="px-4 py-2 bg-green-500 text-black text-sm font-semibold rounded-lg hover:brightness-110 transition-all">
              Search Talent
            </Link>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {shortlist.map((item) => {
              const student = item.students
              return (
                <div key={item.student_id}
                  className="rounded-xl border border-[#222] bg-[#111] p-5 hover:border-green-500/30 transition-all flex flex-col">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 font-bold text-sm">
                        {student?.full_name?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-white font-semibold text-sm">{student?.full_name}</p>
                        <p className="text-gray-500 text-xs">{student?.university}</p>
                      </div>
                    </div>
                    <button onClick={() => handleRemove(item.student_id)}
                      className="p-2 rounded-lg border border-red-500/20 text-red-400 hover:bg-red-500/10 transition-all">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  <div className="flex items-center gap-2 mb-4">
                    <span className={`text-xl font-bold ${getTrustColor(student?.trust_score || 0)}`}>
                      {student?.trust_score || 0}
                    </span>
                    <div className="flex-1">
                      <div className="h-1.5 bg-[#222] rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${
                          (student?.trust_score || 0) >= 80 ? 'bg-green-500' :
                          (student?.trust_score || 0) >= 50 ? 'bg-yellow-500' :
                          (student?.trust_score || 0) >= 25 ? 'bg-orange-500' : 'bg-gray-600'
                        }`} style={{ width: `${student?.trust_score || 0}%` }} />
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5">Trust Score</p>
                    </div>
                  </div>

                  {student?.grad_year && (
                    <p className="text-xs text-gray-500 mb-3">Class of {student.grad_year}</p>
                  )}

                  <div className="mt-auto pt-3 border-t border-[#222] flex items-center justify-between">
                    <span className="text-xs text-gray-600">
                      Saved {new Date(item.created_at).toLocaleDateString()}
                    </span>
                    {student?.github_url && (
                      <a href={student.github_url} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-gray-500 hover:text-green-400 transition-colors">
                        GitHub →
                      </a>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}