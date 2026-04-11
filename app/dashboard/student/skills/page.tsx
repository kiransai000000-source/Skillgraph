'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

interface Skill {
  id: string
  name: string
}

interface ProjectSkill {
  id: string
  project_id: string
  skill_id: string
  skills: Skill
  projects: { title: string }
}

interface SkillVerification {
  id: string
  project_skill_id: string
  verified_at: string
  comment: string | null
  faculty: { full_name: string; institution: string } | null
}

interface Student {
  id: string
  full_name: string
  email: string
  university: string
  trust_score: number
}

const navLinks = [
  {
    href: '/dashboard/student',
    label: 'Dashboard',
    active: false,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: '/dashboard/student/projects',
    label: 'My Projects',
    active: false,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/student/skills',
    label: 'My Skills',
    active: true,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/student/profile',
    label: 'Profile',
    active: false,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
]

export default function StudentSkillsPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [student, setStudent] = useState<Student | null>(null)
  const [projectSkills, setProjectSkills] = useState<ProjectSkill[]>([])
  const [verifications, setVerifications] = useState<SkillVerification[]>([])
  const [filter, setFilter] = useState<'all' | 'verified' | 'unverified'>('all')

  const fetchData = useCallback(async (uid: string) => {
    const [
      { data: studentData },
      { data: psData },
    ] = await Promise.all([
      supabase.from('students').select('*').eq('id', uid).single(),
      supabase.from('project_skills').select('*, skills(*), projects(title)').in(
        'project_id',
        (await supabase.from('projects').select('id').eq('student_id', uid)).data?.map(p => p.id) || []
      ),
    ])

    if (studentData) setStudent(studentData)

    if (psData && psData.length > 0) {
      setProjectSkills(psData as ProjectSkill[])
      const psIds = psData.map((ps: ProjectSkill) => ps.id)
      const { data: verData } = await supabase
        .from('skill_verifications')
        .select('*, faculty(full_name, institution)')
        .in('project_skill_id', psIds)
      if (verData) setVerifications(verData as SkillVerification[])
    }
  }, [])

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }
      await fetchData(user.id)
      setLoading(false)
    }
    init()
  }, [router, fetchData])

  const isVerified = (psId: string) => verifications.some(v => v.project_skill_id === psId)
  const getVerification = (psId: string) => verifications.find(v => v.project_skill_id === psId)

  const uniqueSkills = Array.from(
    new Map(projectSkills.map(ps => [ps.skill_id, ps])).values()
  )

  const filtered = uniqueSkills.filter(ps => {
    if (filter === 'verified') return isVerified(ps.id)
    if (filter === 'unverified') return !isVerified(ps.id)
    return true
  })

  const verifiedCount = uniqueSkills.filter(ps => isVerified(ps.id)).length
  const unverifiedCount = uniqueSkills.length - verifiedCount

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white">

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      <aside className={`fixed top-0 left-0 h-full w-60 bg-[#030303] border-r border-[#1a1a1a] z-50 flex flex-col transition-transform duration-300 lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="p-5 border-b border-[#1a1a1a]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 bg-green-500 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="text-lg font-bold text-white">SkillGraph</span>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setSidebarOpen(false)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
                link.active
                  ? 'bg-green-500/15 text-green-400 border border-green-500/20'
                  : 'text-gray-500 hover:bg-[#111] hover:text-gray-200'
              }`}
            >
              <span className={link.active ? 'text-green-400' : 'text-gray-600'}>{link.icon}</span>
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1a1a1a]">
          {student && (
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 text-sm font-bold shrink-0">
                {student.full_name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{student.full_name}</p>
              </div>
            </div>
          )}
          <button
            onClick={async () => { await supabase.auth.signOut(); router.push('/auth/login') }}
            className="w-full flex items-center gap-2 text-xs text-gray-500 hover:text-red-400 transition-colors py-1"
          >
            <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign Out
          </button>
        </div>
      </aside>

      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 bg-black/80 backdrop-blur-md border-b border-[#1a1a1a] px-4 lg:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-400 hover:text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <h1 className="text-lg font-semibold text-white">My Skills</h1>
          </div>
          <Link
            href="/dashboard/student/projects"
            className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:brightness-110 text-black font-semibold text-sm rounded-lg transition-all"
          >
            + Add Project
          </Link>
        </header>

        <main className="p-4 lg:p-8">

          <div className="mb-8">
            <h2 className="text-2xl font-bold text-white">My Skills</h2>
            <p className="text-gray-500 text-sm mt-1">All skills extracted from your projects</p>
          </div>

          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Total Skills</p>
              <p className="text-2xl font-bold text-white">{uniqueSkills.length}</p>
            </div>
            <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Verified</p>
              <p className="text-2xl font-bold text-green-400">{verifiedCount}</p>
            </div>
            <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-4">
              <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Pending</p>
              <p className="text-2xl font-bold text-yellow-400">{unverifiedCount}</p>
            </div>
          </div>

          <div className="flex gap-2 mb-6">
            {(['all', 'verified', 'unverified'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all capitalize ${
                  filter === f
                    ? 'bg-green-500 text-black'
                    : 'bg-[#0a0a0a] border border-[#1a1a1a] text-gray-400 hover:text-white'
                }`}
              >
                {f}
              </button>
            ))}
          </div>

          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-24 gap-4 rounded-2xl border border-dashed border-[#1a1a1a]">
              <span className="text-5xl">🎯</span>
              <p className="text-white font-medium">No skills yet</p>
              <p className="text-gray-500 text-sm text-center max-w-sm">
                Add projects and select your tech stack to see skills appear here
              </p>
              <Link
                href="/dashboard/student/projects"
                className="px-5 py-2.5 bg-green-500 text-black font-semibold rounded-xl text-sm hover:brightness-110 transition-all"
              >
                Add a Project
              </Link>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {filtered.map((ps) => {
                const verified = isVerified(ps.id)
                const verification = getVerification(ps.id)
                return (
                  <div
                    key={ps.id}
                    className={`bg-[#0a0a0a] border rounded-2xl p-5 transition-all duration-200 ${
                      verified ? 'border-green-500/25 hover:border-green-500/40' : 'border-[#1a1a1a] hover:border-[#333]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold ${
                          verified ? 'bg-green-500/15 text-green-400' : 'bg-[#1a1a1a] text-gray-400'
                        }`}>
                          {ps.skills?.name?.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-white">{ps.skills?.name}</p>
                          <p className="text-xs text-gray-500">{ps.projects?.title}</p>
                        </div>
                      </div>
                      {verified ? (
                        <span className="shrink-0 px-2.5 py-1 text-xs font-medium rounded-full bg-green-500/15 text-green-400 border border-green-500/25">
                          ✓ Verified
                        </span>
                      ) : (
                        <span className="shrink-0 px-2.5 py-1 text-xs font-medium rounded-full bg-gray-500/15 text-gray-400 border border-gray-500/25">
                          Not Verified
                        </span>
                      )}
                    </div>

                    {verified && verification && (
                      <div className="mt-3 pt-3 border-t border-[#1a1a1a]">
                        {verification.faculty && (
                          <p className="text-xs text-gray-500 mb-1">
                            Verified by <span className="text-green-400">{verification.faculty.full_name}</span>
                            {verification.faculty.institution ? ` · ${verification.faculty.institution}` : ''}
                          </p>
                        )}
                        {verification.comment && (
                          <p className="text-xs text-gray-600 italic">"{verification.comment}"</p>
                        )}
                        <p className="text-xs text-gray-600 mt-1">
                          {new Date(verification.verified_at).toLocaleDateString('en-IN', {
                            day: 'numeric', month: 'short', year: 'numeric'
                          })}
                        </p>
                      </div>
                    )}

                    {!verified && (
                      <div className="mt-3 pt-3 border-t border-[#1a1a1a]">
                        <p className="text-xs text-gray-600">
                          Request faculty verification from the projects page to verify this skill
                        </p>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}

        </main>
      </div>
    </div>
  )
}