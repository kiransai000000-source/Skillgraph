'use client'

import { useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { supabase } from '@/lib/supabase'

interface Project {
  id: string
  student_id: string
  title: string
  description: string
  github_url: string | null
  live_url?: string | null
  status: string
  created_at: string
}

interface Skill {
  id: string
  name: string
}

interface ProjectSkill {
  project_id: string
  skill_id: string
  skills: Skill
}

interface VerificationRequest {
  id: string
  project_id: string
  student_id: string
  faculty_id: string | null
  status: string
}

interface Student {
  id: string
  full_name: string
  email: string
  university: string
  grad_year: number
  trust_score: number
}

interface Faculty {
  id: string
  full_name: string
  department: string
  university: string
  designation: string
}

type VerificationStatus = 'approved' | 'pending' | 'not_requested'

const navLinks = [
  {
    href: '/dashboard/student',
    label: 'Dashboard',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
      </svg>
    ),
  },
  {
    href: '/dashboard/student/projects',
    label: 'My Projects',
    active: true,
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/student/skills',
    label: 'My Skills',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
  },
  {
    href: '/dashboard/student/profile',
    label: 'Profile',
    icon: (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      </svg>
    ),
  },
]

function StatusBadge({ status }: { status: VerificationStatus }) {
  const config = {
    approved: { cls: 'bg-green-500/15 text-green-400 border border-green-500/25', label: '✓ Verified' },
    pending: { cls: 'bg-yellow-500/15 text-yellow-400 border border-yellow-500/25', label: '⏳ Pending' },
    not_requested: { cls: 'bg-gray-500/15 text-gray-400 border border-gray-500/25', label: 'Not Requested' },
  }
  const { cls, label } = config[status]
  return (
    <span className={`shrink-0 px-2.5 py-1 text-xs font-medium rounded-full ${cls}`}>
      {label}
    </span>
  )
}

function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return (
    <div className={`fixed top-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl border shadow-2xl backdrop-blur-sm ${
      type === 'success'
        ? 'bg-green-500/10 border-green-500/30 text-green-400'
        : 'bg-red-500/10 border-red-500/30 text-red-400'
    }`}>
      {type === 'success' ? (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
        </svg>
      )}
      <p className="text-sm font-medium">{message}</p>
    </div>
  )
}

export default function StudentProjectsPage() {
  const router = useRouter()
  const [view, setView] = useState<'list' | 'add'>('list')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [requestingId, setRequestingId] = useState<string | null>(null)

  const [projects, setProjects] = useState<Project[]>([])
  const [allSkills, setAllSkills] = useState<Skill[]>([])
  const [projectSkillsMap, setProjectSkillsMap] = useState<Record<string, Skill[]>>({})
  const [verificationRequests, setVerificationRequests] = useState<VerificationRequest[]>([])
  const [currentUser, setCurrentUser] = useState<Student | null>(null)
  const [userId, setUserId] = useState<string | null>(null)

  // Form state
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [githubUrl, setGithubUrl] = useState('')
  const [liveUrl, setLiveUrl] = useState('')
  const [selectedSkills, setSelectedSkills] = useState<string[]>([])
  const [skillSearch, setSkillSearch] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  // Faculty modal state
  const [showFacultyModal, setShowFacultyModal] = useState(false)
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null)
  const [facultyList, setFacultyList] = useState<Faculty[]>([])
  const [facultyLoading, setFacultyLoading] = useState(false)
  const [verificationMessage, setVerificationMessage] = useState('')

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 4000)
  }

  const fetchData = useCallback(async (uid: string) => {
    const [
      { data: projectsData },
      { data: verificationData },
      { data: skillsData },
      { data: studentData },
    ] = await Promise.all([
      supabase.from('projects').select('*').eq('student_id', uid).order('created_at', { ascending: false }),
      supabase.from('verification_requests').select('*').eq('student_id', uid),
      supabase.from('skills').select('*').order('name'),
      supabase.from('students').select('*').eq('id', uid).single(),
    ])

    if (studentData) setCurrentUser(studentData)
    if (verificationData) setVerificationRequests(verificationData)
    if (skillsData) setAllSkills(skillsData)

    if (projectsData && projectsData.length > 0) {
      setProjects(projectsData)
      const ids = projectsData.map((p) => p.id)
      const { data: psData } = await supabase
        .from('project_skills')
        .select('*, skills(*)')
        .in('project_id', ids)

      if (psData) {
        const map: Record<string, Skill[]> = {}
        psData.forEach((ps: ProjectSkill) => {
          if (!map[ps.project_id]) map[ps.project_id] = []
          if (ps.skills) map[ps.project_id].push(ps.skills)
        })
        setProjectSkillsMap(map)
      }
    } else {
      setProjects([])
    }
  }, [])

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }
      setUserId(user.id)
      await fetchData(user.id)
      setLoading(false)
    }
    init()
  }, [router, fetchData])

  const getStatus = (projectId: string): VerificationStatus => {
    const req = verificationRequests.find((v) => v.project_id === projectId)
    if (!req) return 'not_requested'
    if (req.status === 'approved') return 'approved'
    if (req.status === 'pending') return 'pending'
    return 'not_requested'
  }

  const resetForm = () => {
    setTitle('')
    setDescription('')
    setGithubUrl('')
    setLiveUrl('')
    setSelectedSkills([])
    setSkillSearch('')
    setErrors({})
  }

  const toggleSkill = (id: string) => {
    setSelectedSkills((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    )
  }

  const validate = () => {
    const e: Record<string, string> = {}
    if (!title.trim() || title.trim().length < 3) e.title = 'Title must be at least 3 characters'
    if (!description.trim() || description.trim().length < 20) e.description = 'Description must be at least 20 characters'
    if (selectedSkills.length === 0) e.skills = 'Select at least 1 skill'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate() || !userId) return
    setSubmitting(true)

    try {
      const { data: newProject, error: pe } = await supabase
        .from('projects')
        .insert({
          student_id: userId,
          title: title.trim(),
          description: description.trim(),
          github_url: githubUrl.trim() || null,
          status: 'active',
        })
        .select()
        .single()

      if (pe) throw pe

      const { error: se } = await supabase
        .from('project_skills')
        .insert(selectedSkills.map((skill_id) => ({ project_id: newProject.id, skill_id })))

      if (se) throw se

      showToast('Project added successfully! 🎉', 'success')
      resetForm()
      setView('list')
      await fetchData(userId)
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to add project', 'error')
    } finally {
      setSubmitting(false)
    }
  }

  const openFacultyModal = async (projectId: string) => {
    setSelectedProjectId(projectId)
    setShowFacultyModal(true)
    setFacultyLoading(true)
    const { data } = await supabase
      .from('faculty')
      .select('id, full_name, department, university, designation')
    setFacultyList(data || [])
    setFacultyLoading(false)
  }

  const handleRequestVerification = async (facultyId: string) => {
    if (!userId || !selectedProjectId) return
    setRequestingId(selectedProjectId)
    try {
      // Check if request already exists
      const existing = verificationRequests.find(
        (v) => v.project_id === selectedProjectId && v.faculty_id === facultyId
      )
      if (existing) {
        showToast('You already sent a request to this faculty member.', 'error')
        return
      }

      const { error } = await supabase
        .from('verification_requests')
        .insert({
          project_id: selectedProjectId,
          student_id: userId,
          faculty_id: facultyId,
          status: 'pending',
          message: verificationMessage.trim() || null,
        })

      if (error) throw error

      // Create notification for faculty
      await supabase.from('notifications').insert({
        user_id: facultyId,
        type: 'verification_request',
        message: `${currentUser?.full_name} requested verification for a project.`,
      })

      showToast('Verification request sent to faculty! ✅', 'success')
      setShowFacultyModal(false)
      setVerificationMessage('')
      setSelectedProjectId(null)
      await fetchData(userId)
    } catch (err: unknown) {
      showToast((err as Error).message || 'Failed to send request', 'error')
    } finally {
      setRequestingId(null)
    }
  }

  const filteredSkills = allSkills.filter((s) =>
    s.name.toLowerCase().includes(skillSearch.toLowerCase())
  )

  const statsBar = [
    { label: 'Total', value: projects.length, color: 'text-white' },
    { label: 'Verified', value: projects.filter((p) => getStatus(p.id) === 'approved').length, color: 'text-green-400' },
    { label: 'Pending', value: projects.filter((p) => getStatus(p.id) === 'pending').length, color: 'text-yellow-400' },
    { label: 'Unverified', value: projects.filter((p) => getStatus(p.id) === 'not_requested').length, color: 'text-gray-400' },
  ]

  if (loading) {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
          <p className="text-gray-500 text-sm animate-pulse">Loading your projects...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-black text-white">

      {toast && <Toast message={toast.message} type={toast.type} />}

      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/60 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}

      {/* Faculty Selection Modal */}
      {showFacultyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-2xl w-full max-w-md p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <h3 className="text-lg font-bold text-white">Request Verification</h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Select a faculty member to verify your project
                </p>
              </div>
              <button
                onClick={() => {
                  setShowFacultyModal(false)
                  setVerificationMessage('')
                  setSelectedProjectId(null)
                }}
                className="text-gray-500 hover:text-white transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Project being verified */}
            {selectedProjectId && (
              <div className="mb-4 p-3 bg-[#111] border border-[#1a1a1a] rounded-xl">
                <p className="text-xs text-gray-500 mb-0.5">Requesting verification for</p>
                <p className="text-sm text-white font-medium">
                  {projects.find((p) => p.id === selectedProjectId)?.title}
                </p>
                {projects.find((p) => p.id === selectedProjectId)?.github_url && (
                  <p className="text-xs text-green-400 mt-0.5 truncate">
                    {projects.find((p) => p.id === selectedProjectId)?.github_url}
                  </p>
                )}
              </div>
            )}

            {facultyLoading ? (
              <div className="flex items-center justify-center py-10">
                <div className="w-8 h-8 border-2 border-green-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : facultyList.length === 0 ? (
              <div className="text-center py-10">
                <span className="text-5xl mb-3 block">⏳</span>
                <p className="text-white font-medium">No faculty registered yet</p>
                <p className="text-gray-500 text-sm mt-1 max-w-xs mx-auto">
                  Waiting for professors to register on SkillGraph. Check back soon.
                </p>
              </div>
            ) : (
              <>
                <p className="text-xs text-gray-500 mb-2 uppercase tracking-wider">
                  {facultyList.length} faculty available
                </p>
                <div className="space-y-2 max-h-52 overflow-y-auto mb-4 pr-1">
                  {facultyList.map((faculty) => {
                    const alreadySent = verificationRequests.some(
                      (v) => v.project_id === selectedProjectId && v.faculty_id === faculty.id
                    )
                    return (
                      <button
                        key={faculty.id}
                        onClick={() => !alreadySent && handleRequestVerification(faculty.id)}
                        disabled={alreadySent || requestingId === selectedProjectId}
                        className={`w-full flex items-center gap-3 p-3 rounded-xl border transition-all text-left group ${
                          alreadySent
                            ? 'border-[#1a1a1a] opacity-50 cursor-not-allowed'
                            : 'border-[#1a1a1a] hover:border-green-500/30 hover:bg-green-500/5 cursor-pointer'
                        }`}
                      >
                        <div className="w-9 h-9 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 font-bold text-sm shrink-0">
                          {faculty.full_name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium text-white group-hover:text-green-400 transition-colors truncate">
                            {faculty.full_name}
                          </p>
                          <p className="text-xs text-gray-500 truncate">
                            {faculty.designation} · {faculty.department}
                          </p>
                          <p className="text-xs text-gray-600 truncate">{faculty.university}</p>
                        </div>
                        {alreadySent ? (
                          <span className="text-xs text-yellow-400 shrink-0">Sent</span>
                        ) : requestingId === selectedProjectId ? (
                          <div className="w-4 h-4 border border-green-400 border-t-transparent rounded-full animate-spin shrink-0" />
                        ) : (
                          <svg className="w-4 h-4 text-gray-600 group-hover:text-green-400 transition-colors shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                          </svg>
                        )}
                      </button>
                    )
                  })}
                </div>

                <div>
                  <label className="block text-xs text-gray-500 mb-1.5 uppercase tracking-wider">
                    Message to faculty (optional)
                  </label>
                  <textarea
                    value={verificationMessage}
                    onChange={(e) => setVerificationMessage(e.target.value)}
                    placeholder="e.g. This is my Web Dev course project from last semester..."
                    rows={3}
                    className="w-full px-3 py-2.5 bg-black border border-[#1a1a1a] rounded-lg text-white placeholder-gray-600 text-sm focus:outline-none focus:border-green-500 transition-colors resize-none"
                  />
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* Sidebar */}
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
              {link.label === 'My Projects' && projects.length > 0 && (
                <span className="ml-auto text-xs bg-[#1a1a1a] text-gray-500 rounded-full px-2 py-0.5">
                  {projects.length}
                </span>
              )}
            </Link>
          ))}
        </nav>

        <div className="p-4 border-t border-[#1a1a1a]">
          {currentUser && (
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-green-500/20 border border-green-500/30 flex items-center justify-center text-green-400 text-sm font-bold shrink-0">
                {currentUser.full_name?.charAt(0).toUpperCase()}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-white truncate">{currentUser.full_name}</p>
                <p className="text-xs text-gray-500 truncate">{currentUser.email}</p>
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

      {/* Main */}
      <div className="lg:pl-60">
        <header className="sticky top-0 z-30 bg-black/80 backdrop-blur-md border-b border-[#1a1a1a] px-4 lg:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={() => setSidebarOpen(true)} className="lg:hidden text-gray-400 hover:text-white">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            {view === 'add' && (
              <button
                onClick={() => { resetForm(); setView('list') }}
                className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
                Back to Projects
              </button>
            )}
          </div>
          {view === 'list' && (
            <button
              onClick={() => setView('add')}
              className="flex items-center gap-2 px-4 py-2 bg-green-500 hover:brightness-110 text-black font-semibold text-sm rounded-lg transition-all"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
              Add Project
            </button>
          )}
        </header>

        <main className="p-4 lg:p-8">

          {/* LIST VIEW */}
          {view === 'list' && (
            <>
              <div className="mb-8">
                <h1 className="text-2xl lg:text-3xl font-bold text-white">My Projects</h1>
                <p className="text-gray-500 mt-1 text-sm">Manage and track your project portfolio</p>
              </div>

              {projects.length > 0 && (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
                  {statsBar.map((s) => (
                    <div key={s.label} className="bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl p-4 hover:border-green-500/15 transition-colors">
                      <p className="text-xs text-gray-500 uppercase tracking-wider mb-1">{s.label}</p>
                      <p className={`text-2xl font-bold ${s.color}`}>{s.value}</p>
                    </div>
                  ))}
                </div>
              )}

              {projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-24 gap-5 rounded-2xl border border-dashed border-[#1a1a1a]">
                  <span className="text-6xl">🚀</span>
                  <div className="text-center">
                    <h2 className="text-xl font-bold text-white mb-2">No projects yet</h2>
                    <p className="text-gray-500 text-sm max-w-sm">
                      Add your first project to start building your verified skill profile
                    </p>
                  </div>
                  <button
                    onClick={() => setView('add')}
                    className="flex items-center gap-2 px-6 py-3 bg-green-500 hover:brightness-110 text-black font-semibold rounded-xl transition-all"
                  >
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                    </svg>
                    Add Your First Project
                  </button>
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {projects.map((project) => {
                    const status = getStatus(project.id)
                    const skills = projectSkillsMap[project.id] || []
                    const githubLink = project.github_url

                    return (
                      <div
                        key={project.id}
                        className="group bg-[#0a0a0a] border border-[#1a1a1a] hover:border-green-500/25 rounded-2xl p-5 transition-all duration-200 flex flex-col"
                      >
                        <div className="flex items-start justify-between gap-3 mb-3">
                          <h3 className="text-base font-semibold text-white group-hover:text-green-400 transition-colors leading-snug">
                            {project.title}
                          </h3>
                          <StatusBadge status={status} />
                        </div>

                        <p className="text-gray-500 text-sm line-clamp-2 mb-4 flex-1">
                          {project.description}
                        </p>

                        {githubLink ? (
                          <a href={githubLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-xs text-gray-400 hover:text-white mb-4 transition-colors w-fit">
                            <svg className="w-3.5 h-3.5 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                            </svg>
                            <span className="truncate max-w-[180px]">
                              {githubLink.replace('https://github.com/', '')}
                            </span>
                          </a>
                        ) : null}

                        {skills.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-4">
                            {skills.map((skill) => (
                              <span key={skill.id} className="px-2.5 py-0.5 bg-[#111] border border-[#1a1a1a] text-gray-400 text-xs rounded-full">
                                {skill.name}
                              </span>
                            ))}
                          </div>
                        )}

                        <div className="flex items-center justify-between pt-4 border-t border-[#1a1a1a] mt-auto">
                          <span className="text-xs text-gray-600">
                            {new Date(project.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric', month: 'short', year: 'numeric',
                            })}
                          </span>
                          {status === 'not_requested' && (
                            <button
                              onClick={() => openFacultyModal(project.id)}
                              className="flex items-center gap-1.5 text-xs text-green-400 border border-green-500/25 hover:bg-green-500/10 px-3 py-1.5 rounded-lg transition-colors"
                            >
                              <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                              </svg>
                              Request Verification
                            </button>
                          )}
                          {status === 'pending' && (
                            <span className="text-xs text-yellow-400/70">Awaiting faculty review</span>
                          )}
                          {status === 'approved' && (
                            <span className="text-xs text-green-400/70">Faculty verified ✓</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </>
          )}

          {/* ADD PROJECT VIEW */}
          {view === 'add' && (
            <div className="max-w-2xl mx-auto">
              <div className="mb-8">
                <h1 className="text-2xl font-bold text-white">Add New Project</h1>
                <p className="text-gray-500 mt-1 text-sm">Fill in the details below to add a project to your portfolio</p>
              </div>

              <form onSubmit={handleSubmit} className="space-y-6">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Project Title <span className="text-red-400">*</span>
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. E-commerce Dashboard"
                    className="w-full px-4 py-3 bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-green-500 transition-colors"
                  />
                  {errors.title && <p className="text-red-400 text-xs mt-1.5">{errors.title}</p>}
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    GitHub Repository URL <span className="text-gray-600 font-normal">(optional)</span>
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600">
                      <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 0c-6.626 0-12 5.373-12 12 0 5.302 3.438 9.8 8.207 11.387.599.111.793-.261.793-.577v-2.234c-3.338.726-4.033-1.416-4.033-1.416-.546-1.387-1.333-1.756-1.333-1.756-1.089-.745.083-.729.083-.729 1.205.084 1.839 1.237 1.839 1.237 1.07 1.834 2.807 1.304 3.492.997.107-.775.418-1.305.762-1.604-2.665-.305-5.467-1.334-5.467-5.931 0-1.311.469-2.381 1.236-3.221-.124-.303-.535-1.524.117-3.176 0 0 1.008-.322 3.301 1.23.957-.266 1.983-.399 3.003-.404 1.02.005 2.047.138 3.006.404 2.291-1.552 3.297-1.23 3.297-1.23.653 1.653.242 2.874.118 3.176.77.84 1.235 1.911 1.235 3.221 0 4.609-2.807 5.624-5.479 5.921.43.372.823 1.102.823 2.222v3.293c0 .319.192.694.801.576 4.765-1.589 8.199-6.086 8.199-11.386 0-6.627-5.373-12-12-12z" />
                      </svg>
                    </div>
                    <input
                      type="url"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="https://github.com/username/project"
                      className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-green-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-2">
                    Live Demo URL <span className="text-gray-600 font-normal">(optional)</span>
                  </label>
                  <div className="relative">
                    <div className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-600">
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                      </svg>
                    </div>
                    <input
                      type="url"
                      value={liveUrl}
                      onChange={(e) => setLiveUrl(e.target.value)}
                      placeholder="https://yourproject.vercel.app"
                      className="w-full pl-10 pr-4 py-3 bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-green-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-300">
                      Project Description <span className="text-red-400">*</span>
                    </label>
                    <span className={`text-xs ${description.length < 20 ? 'text-gray-600' : 'text-green-400'}`}>
                      {description.length} chars {description.length < 20 ? `(need ${20 - description.length} more)` : '✓'}
                    </span>
                  </div>
                  <textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe what your project does, what problem it solves, technologies used, and what you learned..."
                    rows={5}
                    className="w-full px-4 py-3 bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-green-500 transition-colors resize-none"
                  />
                  {errors.description && <p className="text-red-400 text-xs mt-1.5">{errors.description}</p>}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-sm font-medium text-gray-300">
                      Tech Stack / Skills Used <span className="text-red-400">*</span>
                    </label>
                    {selectedSkills.length > 0 && (
                      <span className="text-xs text-green-400 bg-green-500/10 border border-green-500/20 px-2.5 py-1 rounded-full">
                        {selectedSkills.length} selected
                      </span>
                    )}
                  </div>
                  <div className="relative mb-3">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input
                      type="text"
                      value={skillSearch}
                      onChange={(e) => setSkillSearch(e.target.value)}
                      placeholder="Search skills..."
                      className="w-full pl-9 pr-4 py-2.5 bg-[#0a0a0a] border border-[#1a1a1a] rounded-lg text-white placeholder-gray-600 text-sm focus:outline-none focus:border-green-500 transition-colors"
                    />
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-3 gap-2 max-h-64 overflow-y-auto pr-1">
                    {filteredSkills.map((skill) => {
                      const selected = selectedSkills.includes(skill.id)
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={() => toggleSkill(skill.id)}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-lg border text-sm font-medium transition-all text-left ${
                            selected
                              ? 'bg-green-500/10 border-green-500/40 text-green-400'
                              : 'bg-black border-[#1a1a1a] text-gray-400 hover:border-[#333] hover:text-gray-200'
                          }`}
                        >
                          <span className={`w-4 h-4 rounded border shrink-0 flex items-center justify-center transition-all ${selected ? 'bg-green-500 border-green-500' : 'border-[#333]'}`}>
                            {selected && (
                              <svg className="w-3 h-3 text-black" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                              </svg>
                            )}
                          </span>
                          <span className="truncate">{skill.name}</span>
                        </button>
                      )
                    })}
                  </div>
                  {selectedSkills.length > 0 && (
                    <div className="mt-3 p-3 bg-[#0a0a0a] border border-[#1a1a1a] rounded-xl">
                      <p className="text-xs text-gray-500 mb-2">Selected:</p>
                      <div className="flex flex-wrap gap-1.5">
                        {selectedSkills.map((id) => {
                          const skill = allSkills.find((s) => s.id === id)
                          return skill ? (
                            <span key={id} className="flex items-center gap-1 px-2.5 py-1 bg-green-500/10 border border-green-500/20 text-green-400 text-xs rounded-full">
                              {skill.name}
                              <button type="button" onClick={() => toggleSkill(id)} className="text-green-500/60 hover:text-green-400 ml-0.5">×</button>
                            </span>
                          ) : null
                        })}
                      </div>
                    </div>
                  )}
                  {errors.skills && <p className="text-red-400 text-xs mt-1.5">{errors.skills}</p>}
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full flex items-center justify-center gap-2 px-6 py-3.5 bg-green-500 hover:brightness-110 disabled:opacity-50 text-black font-semibold rounded-xl transition-all"
                  >
                    {submitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-black border-t-transparent rounded-full animate-spin" />
                        Adding Project...
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
                        </svg>
                        Add Project
                      </>
                    )}
                  </button>
                  <p className="text-center text-xs text-gray-600 mt-3">
                    After adding, request faculty verification from the projects list
                  </p>
                </div>
              </form>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}