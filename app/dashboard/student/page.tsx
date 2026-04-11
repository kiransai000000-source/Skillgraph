'use client'

import { useEffect, useState, useCallback } from 'react'
import Link from 'next/link'
import { useRouter, usePathname } from 'next/navigation'
import { supabase } from '@/lib/supabase'
import {
  RadarChart,
  Radar,
  PolarGrid,
  PolarAngleAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

interface Student {
  id: string
  full_name: string
  email: string
  university: string
  trust_score: number
  grad_year: number
}

interface Project {
  id: string
  title: string
  description: string
  github_url: string | null
  student_id: string
  created_at: string
}

interface Skill {
  id: string
  name: string
}

interface ProjectSkill {
  id: string
  project_id: string
  skill_id: string
  skills: Skill
}

interface SkillVerification {
  id: string
  project_skill_id: string
}

interface SkillData {
  skill: string
  value: number
  verified: boolean
}

const navLinks = [
  {
    name: 'Dashboard',
    href: '/dashboard/student',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    name: 'My Projects',
    href: '/dashboard/student/projects',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
  {
    name: 'My Skills',
    href: '/dashboard/student/skills',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
  },
  {
    name: 'Profile',
    href: '/dashboard/student/profile',
    icon: (
      <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
]

function getTrustScoreColor(score: number) {
  if (score >= 80) return 'text-green-400'
  if (score >= 50) return 'text-yellow-400'
  if (score >= 25) return 'text-orange-400'
  return 'text-red-400'
}

function getTrustScoreLabel(score: number) {
  if (score >= 80) return 'Highly Trusted'
  if (score >= 50) return 'Moderately Trusted'
  if (score >= 25) return 'Limited Trust'
  return 'New Profile'
}

function getTrustScoreBar(score: number) {
  if (score >= 80) return 'bg-green-500'
  if (score >= 50) return 'bg-yellow-500'
  if (score >= 25) return 'bg-orange-500'
  return 'bg-red-500'
}

export default function StudentDashboard() {
  const router = useRouter()
  const pathname = usePathname()
  const [loading, setLoading] = useState(true)
  const [student, setStudent] = useState<Student | null>(null)
  const [projects, setProjects] = useState<Project[]>([])
  const [skillData, setSkillData] = useState<SkillData[]>([])
  const [verifiedSkillsCount, setVerifiedSkillsCount] = useState(0)
  const [pendingRequestsCount, setPendingRequestsCount] = useState(0)
  const [projectVerificationStatus, setProjectVerificationStatus] = useState<Record<string, 'verified' | 'pending' | 'not_requested'>>({})
  const [projectSkillsMap, setProjectSkillsMap] = useState<Record<string, Skill[]>>({})
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const fetchData = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const [{ data: studentData }, { data: projectsData }] = await Promise.all([
        supabase.from('students').select('*').eq('id', user.id).single(),
        supabase.from('projects').select('*').eq('student_id', user.id).order('created_at', { ascending: false }),
      ])

      setStudent(studentData)
      setProjects(projectsData || [])

      const projectIds = (projectsData || []).map((p) => p.id)

      if (projectIds.length > 0) {
        const { data: projectSkillsData } = await supabase
          .from('project_skills')
          .select('*, skills(*)')
          .in('project_id', projectIds)

        const typedProjectSkills = (projectSkillsData as ProjectSkill[]) || []

        const skillsMap: Record<string, Skill[]> = {}
        typedProjectSkills.forEach((ps) => {
          if (!skillsMap[ps.project_id]) skillsMap[ps.project_id] = []
          if (ps.skills) skillsMap[ps.project_id].push(ps.skills)
        })
        setProjectSkillsMap(skillsMap)

        const projectSkillIds = typedProjectSkills.map((ps) => ps.id)

        const [verificationsResult, pendingResult] = await Promise.all([
          projectSkillIds.length > 0
            ? supabase.from('skill_verifications').select('*').in('project_skill_id', projectSkillIds)
            : Promise.resolve({ data: [] }),
          supabase.from('verification_requests').select('*').eq('student_id', user.id).eq('status', 'pending'),
        ])

        const verificationsData = (verificationsResult.data as SkillVerification[]) || []
        const pendingData = pendingResult.data || []

        const approvedCount = allRequests.filter((r: any) => r.status === 'approved').length
        setVerifiedSkillsCount(approvedCount)
        setPendingRequestsCount(pendingData.length)

        const verifiedProjectSkillIds = new Set(verificationsData.map((v) => v.project_skill_id))

        const skillMap = new Map<string, { count: number; verified: boolean }>()
        typedProjectSkills.forEach((ps) => {
          if (ps.skills) {
            const isVerified = verifiedProjectSkillIds.has(ps.id)
            const existing = skillMap.get(ps.skills.name)
            if (existing) {
              existing.count++
              if (isVerified) existing.verified = true
            } else {
              skillMap.set(ps.skills.name, { count: 1, verified: isVerified })
            }
          }
        })

        setSkillData(
          Array.from(skillMap.entries()).map(([skill, d]) => ({
            skill,
            value: Math.min(d.count * 25, 100),
            verified: d.verified,
          }))
        )

            const allRequestsResult = await supabase
              .from('verification_requests')
              .select('*')
              .eq('student_id', user.id)

            const allRequests = allRequestsResult.data || []
            const statusMap: Record<string, 'verified' | 'pending' | 'not_requested'> = {}
            for (const project of projectsData || []) {
              const req = allRequests.find((r: any) => r.project_id === project.id)
              if (req?.status === 'approved') statusMap[project.id] = 'verified'
              else if (req?.status === 'pending') statusMap[project.id] = 'pending'
              else statusMap[project.id] = 'not_requested'
            }
            setProjectVerificationStatus(statusMap)

      } else {
        const { data: pendingData } = await supabase
          .from('verification_requests')
          .select('*')
          .eq('student_id', user.id)
          .eq('status', 'pending')
        setPendingRequestsCount((pendingData || []).length)
      }
    } catch (error) {
      console.error('Error fetching data:', error)
    } finally {
      setLoading(false)
    }
  }, [router])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/auth/login')
  }

  const getStatusBadge = (status: 'verified' | 'pending' | 'not_requested') => {
    const config = {
      verified: { cls: 'bg-green-500/20 text-green-400 border border-green-500/30', label: '✓ Verified' },
      pending: { cls: 'bg-yellow-500/20 text-yellow-400 border border-yellow-500/30', label: '⏳ Pending' },
      not_requested: { cls: 'bg-gray-500/20 text-gray-400 border border-gray-500/30', label: 'Not Requested' },
    }
    const { cls, label } = config[status]
    return (
      <span className={`rounded-full px-3 py-1 text-xs font-medium ${cls}`}>
        {label}
      </span>
    )
  }

  const profileCompletion = () => {
    let score = 0
    if (student?.full_name) score += 20
    if (student?.university) score += 20
    if (student?.grad_year) score += 20
    if (projects.length > 0) score += 20
    if (verifiedSkillsCount > 0) score += 20
    return score
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-black">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-green-500 border-t-transparent" />
          <p className="text-gray-400 text-sm animate-pulse">Loading your dashboard...</p>
        </div>
      </div>
    )
  }

  const trustScore = student?.trust_score ?? 0
  const completion = profileCompletion()

  return (
    <div className="flex min-h-screen bg-black">

      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/60 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside className={`fixed left-0 top-0 z-30 flex h-full w-60 flex-col border-r border-[#1a1a1a] bg-[#030303] transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'} lg:translate-x-0`}>
        
        {/* Logo */}
        <div className="flex items-center gap-2 p-6 border-b border-[#1a1a1a]">
          <div className="h-8 w-8 rounded-lg bg-green-500 flex items-center justify-center">
            <svg className="h-5 w-5 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          </div>
          <h1 className="text-xl font-bold text-white">SkillGraph</h1>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navLinks.map((link) => {
            const isActive = pathname === link.href
            return (
              <Link
                key={link.name}
                href={link.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  isActive
                    ? 'bg-green-500/15 text-green-400 border border-green-500/20'
                    : 'text-gray-500 hover:bg-[#111] hover:text-gray-200'
                }`}
              >
                <span className={isActive ? 'text-green-400' : 'text-gray-600'}>{link.icon}</span>
                {link.name}
                {link.name === 'My Projects' && projects.length > 0 && (
                  <span className="ml-auto text-xs bg-[#222] text-gray-400 rounded-full px-2 py-0.5">
                    {projects.length}
                  </span>
                )}
                {link.name === 'Dashboard' && pendingRequestsCount > 0 && (
                  <span className="ml-auto text-xs bg-yellow-500/20 text-yellow-400 rounded-full px-2 py-0.5">
                    {pendingRequestsCount}
                  </span>
                )}
              </Link>
            )
          })}
        </nav>

        {/* Profile completion bar */}
        <div className="px-4 py-3 border-t border-[#1a1a1a]">
          <div className="flex items-center justify-between mb-1.5">
            <p className="text-xs text-gray-500">Profile completion</p>
            <p className="text-xs text-green-400 font-medium">{completion}%</p>
          </div>
          <div className="h-1.5 w-full rounded-full bg-[#222]">
            <div
              className="h-1.5 rounded-full bg-green-500 transition-all duration-500"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>

        {/* User info */}
        <div className="p-4 border-t border-[#1a1a1a]">
          <div className="flex items-center gap-3 mb-3">
            <div className="h-8 w-8 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 text-sm font-bold">
              {student?.full_name?.charAt(0).toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white font-medium truncate">{student?.full_name}</p>
              <p className="text-xs text-gray-500 truncate">{student?.email}</p>
            </div>
          </div>
          <button
            onClick={handleSignOut}
            className="w-full flex items-center gap-2 text-xs text-gray-500 hover:text-red-400 transition-colors py-1"
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
            </svg>
            Sign out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="lg:ml-60 flex-1 min-h-screen">

        {/* Top bar */}
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-[#1a1a1a] bg-black/80 backdrop-blur-sm px-6 py-4">
          <button
            className="lg:hidden text-gray-400 hover:text-white transition-colors"
            onClick={() => setSidebarOpen(true)}
          >
            <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="hidden lg:block">
            <p className="text-sm text-gray-500">
              {new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
            </p>
          </div>
          <div className="flex items-center gap-3 ml-auto">
            {pendingRequestsCount > 0 && (
              <div className="flex items-center gap-2 rounded-full bg-yellow-500/10 border border-yellow-500/20 px-3 py-1.5">
                <span className="h-2 w-2 rounded-full bg-yellow-400 animate-pulse" />
                <span className="text-xs text-yellow-400">{pendingRequestsCount} pending</span>
              </div>
            )}
            <Link
              href="/dashboard/student/projects"
              className="flex items-center gap-2 rounded-lg bg-green-500 px-4 py-2 text-sm font-semibold text-black hover:brightness-110 transition-all"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              Add Project
            </Link>
          </div>
        </header>

        <div className="p-6 lg:p-8">

          {/* Welcome header */}
          <div className="mb-8">
            <h2 className="text-2xl lg:text-3xl font-bold text-white">
              Welcome back, {student?.full_name?.split(' ')[0]} 👋
            </h2>
            <p className="text-gray-500 mt-1 text-sm">
              {student?.university} · Class of {student?.grad_year}
            </p>
          </div>

          {/* Trust Score Banner — only show if score > 0 */}
          {trustScore > 0 && (
            <div className="mb-6 rounded-xl border border-[#1a1a1a] bg-[#0a0a0a] p-5">
              <div className="flex items-center justify-between mb-3 flex-wrap gap-3">
                <div>
                  <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">Trust Score</p>
                  <div className="flex items-baseline gap-2">
                    <span className={`text-4xl font-bold ${getTrustScoreColor(trustScore)}`}>{trustScore}</span>
                    <span className="text-gray-600 text-lg">/100</span>
                    <span className={`text-sm font-medium ${getTrustScoreColor(trustScore)}`}>· {getTrustScoreLabel(trustScore)}</span>
                  </div>
                </div>
                <Link
                  href="/dashboard/student/projects"
                  className="text-xs text-green-400 hover:text-green-300 transition-colors border border-green-500/20 rounded-lg px-3 py-1.5 bg-green-500/5"
                >
                  Boost score →
                </Link>
              </div>
              <div className="h-2 w-full rounded-full bg-[#1a1a1a]">
                <div
                  className={`h-2 rounded-full transition-all duration-700 ${getTrustScoreBar(trustScore)}`}
                  style={{ width: `${trustScore}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-gray-600">
                Score = (Verified Skills × 10) + (Projects × 5). Add more verified projects to increase your score.
              </p>
            </div>
          )}

          {/* Stat Cards */}
          <div className="mb-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              {
                label: 'Total Projects',
                value: projects.length,
                color: 'text-white',
                icon: '📁',
                sub: projects.length === 0 ? 'Add your first project' : `${projects.length} project${projects.length > 1 ? 's' : ''}`,
              },
              {
                label: 'Verified Skills',
                value: verifiedSkillsCount,
                color: 'text-green-400',
                icon: '✅',
                sub: verifiedSkillsCount === 0 ? 'No verifications yet' : 'Faculty verified',
              },
              {
                label: 'Trust Score',
                value: `${trustScore}/100`,
                color: getTrustScoreColor(trustScore),
                icon: '⭐',
                sub: getTrustScoreLabel(trustScore),
              },
              {
                label: 'Pending',
                value: pendingRequestsCount,
                color: pendingRequestsCount > 0 ? 'text-yellow-400' : 'text-gray-500',
                icon: '⏳',
                sub: pendingRequestsCount > 0 ? 'Awaiting faculty review' : 'No pending requests',
              },
            ].map((card) => (
              <div
                key={card.label}
                className="rounded-xl bg-[#0a0a0a] border border-[#1a1a1a] p-5 hover:border-green-500/20 transition-all duration-200 group"
              >
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs text-gray-500 uppercase tracking-wider">{card.label}</p>
                  <span className="text-lg">{card.icon}</span>
                </div>
                <p className={`text-2xl lg:text-3xl font-bold ${card.color}`}>{card.value}</p>
                <p className="mt-1 text-xs text-gray-600">{card.sub}</p>
              </div>
            ))}
          </div>

          {/* Two column layout for chart + quick actions */}
          <div className="mb-8 grid grid-cols-1 lg:grid-cols-3 gap-6">

            {/* Skill Radar — takes 2/3 width */}
            <div className="lg:col-span-2 rounded-xl bg-[#0a0a0a] border border-[#1a1a1a] p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-lg font-semibold text-white">Skills Radar</h3>
                  <p className="text-xs text-gray-500 mt-0.5">Visual map of your skill portfolio</p>
                </div>
                {skillData.length > 0 && (
                  <Link href="/dashboard/student/skills" className="text-xs text-green-400 hover:text-green-300 transition-colors">
                    View all →
                  </Link>
                )}
              </div>
              {skillData.length === 0 ? (
                <div className="flex h-56 flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-[#222]">
                  <span className="text-4xl">📊</span>
                  <p className="text-gray-500 text-sm text-center">No skills yet.<br />Add a project to see your radar.</p>
                  <Link
                    href="/dashboard/student/projects"
                    className="text-xs text-green-400 border border-green-500/20 rounded-lg px-3 py-1.5 hover:bg-green-500/5 transition-colors"
                  >
                    Add project →
                  </Link>
                </div>
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={skillData} margin={{ top: 10, right: 30, bottom: 10, left: 30 }}>
                      <PolarGrid stroke="#1a1a1a" />
                      <PolarAngleAxis
                        dataKey="skill"
                        tick={{ fill: '#6b7280', fontSize: 11 }}
                      />
                      <Radar
                        name="Skills"
                        dataKey="value"
                        stroke="#22c55e"
                        fill="#22c55e"
                        fillOpacity={0.2}
                        strokeWidth={2}
                      />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#0a0a0a',
                          border: '1px solid #1a1a1a',
                          borderRadius: '8px',
                          fontSize: '12px',
                        }}
                        labelStyle={{ color: '#fff' }}
                        itemStyle={{ color: '#22c55e' }}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Quick Actions panel — takes 1/3 width */}
            <div className="rounded-xl bg-[#0a0a0a] border border-[#1a1a1a] p-6 flex flex-col gap-4">
              <div>
                <h3 className="text-lg font-semibold text-white">Quick Actions</h3>
                <p className="text-xs text-gray-500 mt-0.5">What would you like to do?</p>
              </div>
              <div className="flex flex-col gap-3 flex-1">
                {[
                  {
                    label: 'Add New Project',
                    desc: 'Upload a project with GitHub link',
                    href: '/dashboard/student/projects',
                    icon: '➕',
                    primary: true,
                  },
                  {
                    label: 'View My Skills',
                    desc: 'See all verified skills',
                    href: '/dashboard/student/skills',
                    icon: '🎯',
                    primary: false,
                  },
                  {
                    label: 'Edit Profile',
                    desc: 'Update your information',
                    href: '/dashboard/student/profile',
                    icon: '✏️',
                    primary: false,
                  },
                ].map((action) => (
                  <Link
                    key={action.label}
                    href={action.href}
                    className={`flex items-center gap-3 rounded-lg p-3 transition-all duration-150 group ${
                      action.primary
                        ? 'bg-green-500/10 border border-green-500/20 hover:bg-green-500/20'
                        : 'bg-[#111] border border-[#1a1a1a] hover:border-[#333]'
                    }`}
                  >
                    <span className="text-xl">{action.icon}</span>
                    <div>
                      <p className={`text-sm font-medium ${action.primary ? 'text-green-400' : 'text-white'}`}>
                        {action.label}
                      </p>
                      <p className="text-xs text-gray-500">{action.desc}</p>
                    </div>
                    <svg className="h-4 w-4 text-gray-600 ml-auto group-hover:text-gray-400 transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                    </svg>
                  </Link>
                ))}
              </div>

              {/* Score formula */}
              <div className="rounded-lg bg-[#111] border border-[#1a1a1a] p-3 mt-auto">
                <p className="text-xs text-gray-500 mb-1 font-medium">Trust Score Formula</p>
                <p className="text-xs text-gray-600 leading-relaxed">
                  (Verified Skills × 10) + (Projects × 5)
                </p>
                <p className="text-xs text-green-400 mt-1">
                  Potential: {Math.min((verifiedSkillsCount * 10) + (projects.length * 5), 100)}/100
                </p>
              </div>
            </div>
          </div>

          {/* Projects List */}
          <div className="rounded-xl bg-[#0a0a0a] border border-[#1a1a1a] p-6">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="text-lg font-semibold text-white">Recent Projects</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  {projects.length > 0 ? `${projects.length} project${projects.length > 1 ? 's' : ''} total` : 'No projects yet'}
                </p>
              </div>
              <Link
                href="/dashboard/student/projects"
                className="text-xs text-green-400 hover:text-green-300 transition-colors border border-green-500/20 rounded-lg px-3 py-1.5 hover:bg-green-500/5"
              >
                View all →
              </Link>
            </div>

            {projects.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-4 rounded-xl border border-dashed border-[#1a1a1a]">
                <span className="text-5xl">🚀</span>
                <div className="text-center">
                  <p className="text-white font-medium">No projects yet</p>
                  <p className="text-gray-500 text-sm mt-1">Add your first project to start building your verified skill profile</p>
                </div>
                <Link
                  href="/dashboard/student/projects"
                  className="flex items-center gap-2 px-5 py-2.5 bg-green-500 text-black text-sm font-semibold rounded-lg hover:brightness-110 transition-all"
                >
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                  </svg>
                  Add Your First Project
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {projects.slice(0, 5).map((project) => {
                      const githubLink = project.github_url
                      return (
                        <div
                          key={project.id}
                          className="group rounded-xl border border-[#1a1a1a] bg-[#050505] p-5 hover:border-green-500/20 transition-all duration-200"
                        >
                          <div className="flex items-start justify-between gap-4 flex-wrap">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-3 flex-wrap mb-2">
                                <h4 className="text-base font-semibold text-white group-hover:text-green-400 transition-colors">
                                  {project.title}
                                </h4>
                                {getStatusBadge(projectVerificationStatus[project.id] || 'not_requested')}
                              </div>
                              <p className="text-sm text-gray-500 line-clamp-2 mb-3">{project.description}</p>
                              <div className="flex items-center gap-4 flex-wrap">
                                {githubLink ? (
                                  <a href={githubLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-white transition-colors">
                                    <svg className="h-3.5 w-3.5" fill="currentColor" viewBox="0 0 24 24">
                                      <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                                    </svg>
                                    View on GitHub
                                  </a>
                                ) : null}
                                <span className="text-xs text-gray-600">
                                  {new Date(project.created_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                              </div>
                              {(projectSkillsMap[project.id] || []).length > 0 && (
                                <div className="mt-3 flex flex-wrap gap-1.5">
                                  {(projectSkillsMap[project.id] || []).map((skill) => (
                                    <span key={skill.id} className="rounded-full bg-[#1a1a1a] border border-[#222] px-2.5 py-0.5 text-xs text-gray-400">
                                      {skill.name}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                            {projectVerificationStatus[project.id] === 'not_requested' && (
                              <Link href="/dashboard/student/projects" className="shrink-0 text-xs border border-green-500/30 text-green-400 rounded-lg px-3 py-1.5 hover:bg-green-500/10 transition-colors">
                                Request Verification
                              </Link>
                            )}
                          </div>
                        </div>
                      )
                    })}

                {projects.length > 5 && (
                  <Link
                    href="/dashboard/student/projects"
                    className="flex items-center justify-center gap-2 w-full py-3 rounded-xl border border-dashed border-[#1a1a1a] text-sm text-gray-500 hover:text-green-400 hover:border-green-500/20 transition-all"
                  >
                    View {projects.length - 5} more projects →
                  </Link>
                )}
              </div>
            )}
          </div>

        </div>
      </main>
    </div>
  )
}