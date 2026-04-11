'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface Recruiter {
  id: string
  full_name: string
  company_name: string
  role: string
  email: string
}

interface Student {
  id: string
  full_name: string
  university: string
  trust_score: number
  grad_year: number | null
  github_url: string | null
}

interface StudentWithSkills extends Student {
  skills: string[]
  project_count: number
}

const navLinks = [
  { name: 'Dashboard', href: '/dashboard/recruiter' },
  { name: 'Search Talent', href: '/dashboard/recruiter/search' },
  { name: 'My Shortlist', href: '/dashboard/recruiter/shortlist' },
]

export default function RecruiterDashboard() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [recruiter, setRecruiter] = useState<Recruiter | null>(null)
  const [students, setStudents] = useState<StudentWithSkills[]>([])
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(new Set())
  const [totalStudents, setTotalStudents] = useState(0)
  const [shortlistCount, setShortlistCount] = useState(0)
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    async function fetchData() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const [
        { data: recruiterData },
        { data: studentsData, count },
        { data: shortlistData },
      ] = await Promise.all([
        supabase.from('recruiters').select('*').eq('id', user.id).single(),
        supabase.from('students').select('*', { count: 'exact' }).order('trust_score', { ascending: false }).limit(6),
        supabase.from('shortlists').select('student_id').eq('recruiter_id', user.id),
      ])

      setRecruiter(recruiterData)
      setTotalStudents(count || 0)
      setShortlistCount((shortlistData || []).length)
      setShortlistedIds(new Set((shortlistData || []).map((s: any) => s.student_id)))

      if (studentsData && studentsData.length > 0) {
        const studentIds = studentsData.map((s: Student) => s.id)

        const { data: psData } = await supabase
          .from('project_skills')
          .select('skill_id, skills(name), projects!inner(student_id)')
          .in('projects.student_id', studentIds)

        const skillMap: Record<string, Set<string>> = {}
        const projectMap: Record<string, Set<string>> = {}

        psData?.forEach((ps: any) => {
          const sid = ps.projects?.student_id
          if (!sid) return
          if (!skillMap[sid]) skillMap[sid] = new Set()
          if (!projectMap[sid]) projectMap[sid] = new Set()
          if (ps.skills?.name) skillMap[sid].add(ps.skills.name)
          projectMap[sid].add(ps.project_id)
        })

        setStudents(studentsData.map((s: Student) => ({
          ...s,
          skills: Array.from(skillMap[s.id] || []).slice(0, 4),
          project_count: projectMap[s.id]?.size || 0,
        })))
      }

      setLoading(false)
    }

    fetchData()
  }, [router])

  const handleShortlist = async (studentId: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    if (shortlistedIds.has(studentId)) {
      await supabase.from('shortlists').delete()
        .eq('recruiter_id', user.id).eq('student_id', studentId)
      setShortlistedIds(prev => { const n = new Set(prev); n.delete(studentId); return n })
      setShortlistCount(c => c - 1)
      showToast('Removed from shortlist', 'error')
    } else {
      await supabase.from('shortlists').insert({ recruiter_id: user.id, student_id: studentId })
      setShortlistedIds(prev => new Set(prev).add(studentId))
      setShortlistCount(c => c + 1)
      showToast('Added to shortlist!', 'success')
    }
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
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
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
                link.href === '/dashboard/recruiter'
                  ? 'bg-green-500/10 text-green-500'
                  : 'text-gray-400 hover:bg-[#111] hover:text-white'
              }`}>
              {link.name}
            </Link>
          ))}
        </nav>
        <div className="p-4 border-t border-[#222]">
          <p className="text-xs text-gray-500 mb-1">Signed in as</p>
          <p className="text-sm text-white font-medium truncate">{recruiter?.full_name}</p>
          <p className="text-xs text-gray-500 truncate">{recruiter?.company_name}</p>
          <button
            onClick={async () => { await supabase.auth.signOut(); router.push('/auth/login') }}
            className="mt-3 w-full text-left text-xs text-red-400 hover:text-red-300 transition-colors">
            Sign out
          </button>
        </div>
      </aside>

      {/* Main */}
      <main className="ml-60 flex-1 p-8">
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-white">
            Welcome, {recruiter?.full_name} 👋
          </h2>
          <p className="text-gray-400 mt-1">Find verified student talent for your team</p>
        </div>

        {/* Stat Cards */}
        <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3">
          {[
            { label: 'Students on Platform', value: totalStudents, color: 'text-white' },
            { label: 'My Shortlist', value: shortlistCount, color: 'text-green-500' },
            { label: 'Verified Profiles', value: students.filter(s => s.trust_score > 0).length, color: 'text-yellow-400' },
          ].map((card) => (
            <div key={card.label} className="rounded-xl bg-[#111] border border-[#222] p-6 hover:border-green-500/30 transition-colors">
              <p className="text-sm text-gray-400">{card.label}</p>
              <p className={`mt-2 text-3xl font-bold ${card.color}`}>{card.value}</p>
            </div>
          ))}
        </div>

        {/* Students List */}
        <div className="rounded-xl bg-[#111] border border-[#222] p-6">
          <div className="flex items-center justify-between mb-6">
            <h3 className="text-xl font-semibold text-white">Recently Active Students</h3>
            <Link href="/dashboard/recruiter/search"
              className="text-sm text-green-500 hover:brightness-110 transition-all">
              Search all →
            </Link>
          </div>

          {students.length === 0 ? (
            <div className="flex h-40 items-center justify-center">
              <p className="text-gray-500">No students on the platform yet.</p>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {students.map((student) => (
                <div key={student.id}
                  className="rounded-xl border border-[#222] bg-black p-5 hover:border-green-500/30 transition-all flex flex-col">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 font-bold text-sm">
                        {student.full_name?.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <p className="text-white font-semibold text-sm">{student.full_name}</p>
                        <p className="text-gray-500 text-xs">{student.university}</p>
                      </div>
                    </div>
                    <button
                      onClick={() => handleShortlist(student.id)}
                      className={`p-2 rounded-lg border transition-all ${
                        shortlistedIds.has(student.id)
                          ? 'bg-green-500/15 border-green-500/30 text-green-400'
                          : 'border-[#333] text-gray-600 hover:border-green-500/30 hover:text-green-400'
                      }`}>
                      <svg className="w-4 h-4" fill={shortlistedIds.has(student.id) ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                      </svg>
                    </button>
                  </div>

                  {/* Trust Score */}
                  <div className="flex items-center gap-2 mb-4">
                    <span className={`text-xl font-bold ${getTrustColor(student.trust_score)}`}>
                      {student.trust_score}
                    </span>
                    <div className="flex-1">
                      <div className="h-1.5 bg-[#222] rounded-full overflow-hidden">
                        <div className={`h-full rounded-full ${
                          student.trust_score >= 80 ? 'bg-green-500' :
                          student.trust_score >= 50 ? 'bg-yellow-500' :
                          student.trust_score >= 25 ? 'bg-orange-500' : 'bg-gray-600'
                        }`} style={{ width: `${student.trust_score}%` }} />
                      </div>
                      <p className="text-xs text-gray-600 mt-0.5">Trust Score</p>
                    </div>
                  </div>

                  {/* Skills */}
                  {student.skills.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-4">
                      {student.skills.map((skill) => (
                        <span key={skill} className="px-2 py-0.5 bg-[#1a1a1a] border border-[#222] text-gray-400 text-xs rounded-full">
                          {skill}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-auto pt-3 border-t border-[#222] flex items-center justify-between">
                    <span className="text-xs text-gray-600">
                      {student.project_count} project{student.project_count !== 1 ? 's' : ''}
                    </span>
                    {student.github_url && (
                      <a href={student.github_url} target="_blank" rel="noopener noreferrer"
                        className="text-xs text-gray-500 hover:text-green-400 transition-colors">
                        GitHub →
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}