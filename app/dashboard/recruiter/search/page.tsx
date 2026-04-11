'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { supabase } from '@/lib/supabase'

interface Student {
  id: string
  full_name: string
  university: string
  trust_score: number
  grad_year: number | null
  github_url: string | null
  skills: string[]
  project_count: number
}

interface Skill {
  id: string
  name: string
}

const navLinks = [
  { name: 'Dashboard', href: '/dashboard/recruiter' },
  { name: 'Search Talent', href: '/dashboard/recruiter/search' },
  { name: 'My Shortlist', href: '/dashboard/recruiter/shortlist' },
]

export default function RecruiterSearchPage() {
  const router = useRouter()
  const [loading, setLoading] = useState(true)
  const [searching, setSearching] = useState(false)
  const [students, setStudents] = useState<Student[]>([])
  const [skills, setSkills] = useState<Skill[]>([])
  const [shortlistedIds, setShortlistedIds] = useState<Set<string>>(new Set())
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null)

  const [filters, setFilters] = useState({
    university: '',
    minTrust: 0,
    selectedSkills: [] as string[],
  })

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type })
    setTimeout(() => setToast(null), 3000)
  }

  useEffect(() => {
    async function init() {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/auth/login'); return }

      const [{ data: skillsData }, { data: shortlistData }] = await Promise.all([
        supabase.from('skills').select('*').order('name'),
        supabase.from('shortlists').select('student_id').eq('recruiter_id', user.id),
      ])

      setSkills(skillsData || [])
      setShortlistedIds(new Set((shortlistData || []).map((s: any) => s.student_id)))
      await runSearch(user.id)
      setLoading(false)
    }
    init()
  }, [router])

const runSearch = async (uid?: string) => {
  setSearching(true)

  // Always fetch all students first, filters applied after
  const { data: studentsData } = await supabase
    .from('students')
    .select('*')
    .gte('trust_score', filters.minTrust)
    .order('trust_score', { ascending: false })

  if (!studentsData || studentsData.length === 0) {
    setStudents([])
    setSearching(false)
    return
  }

  // Filter by university client-side (case insensitive partial match)
  let filtered = studentsData
  if (filters.university.trim()) {
    filtered = studentsData.filter((s: any) =>
      s.university?.toLowerCase().includes(filters.university.trim().toLowerCase())
    )
  }

  const studentIds = filtered.map((s: any) => s.id)

  const { data: psData } = await supabase
    .from('project_skills')
    .select('skill_id, project_id, skills(name), projects!inner(student_id)')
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

  let enriched: Student[] = filtered.map((s: any) => ({
    ...s,
    skills: Array.from(skillMap[s.id] || []),
    project_count: projectMap[s.id]?.size || 0,
  }))

  // Filter by selected skills
  if (filters.selectedSkills.length > 0) {
    const selectedSkillNames = skills
      .filter(s => filters.selectedSkills.includes(s.id))
      .map(s => s.name)
    enriched = enriched.filter(s =>
      selectedSkillNames.some(name => s.skills.includes(name))
    )
  }

  setStudents(enriched)
  setSearching(false)
}

  const handleShortlist = async (studentId: string) => {
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return

    if (shortlistedIds.has(studentId)) {
      await supabase.from('shortlists').delete()
        .eq('recruiter_id', user.id).eq('student_id', studentId)
      setShortlistedIds(prev => { const n = new Set(prev); n.delete(studentId); return n })
      showToast('Removed from shortlist', 'error')
    } else {
      await supabase.from('shortlists').insert({ recruiter_id: user.id, student_id: studentId })
      setShortlistedIds(prev => new Set(prev).add(studentId))
      showToast('Added to shortlist!', 'success')
    }
  }

  const toggleSkill = (skillId: string) => {
    setFilters(prev => ({
      ...prev,
      selectedSkills: prev.selectedSkills.includes(skillId)
        ? prev.selectedSkills.filter(id => id !== skillId)
        : [...prev.selectedSkills, skillId],
    }))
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
                link.href === '/dashboard/recruiter/search'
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
          <h2 className="text-3xl font-bold text-white">Search Talent</h2>
          <p className="text-gray-400 mt-1">Find verified students by skill, university, and trust score</p>
        </div>

        {/* Filters */}
        <div className="rounded-xl bg-[#111] border border-[#222] p-6 mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <div>
              <label className="block text-sm text-gray-400 mb-2">University</label>
              <input
                className="w-full px-4 py-3 bg-black border border-[#222] rounded-lg text-white placeholder-gray-600 focus:outline-none focus:border-green-500 text-sm"
                placeholder="Search by university..."
                value={filters.university}
                onChange={e => setFilters(p => ({ ...p, university: e.target.value }))}
              />
            </div>
            <div>
              <label className="block text-sm text-gray-400 mb-2">
                Minimum Trust Score: <span className="text-green-500">{filters.minTrust}</span>
              </label>
              <input type="range" min={0} max={100} step={5}
                value={filters.minTrust}
                onChange={e => setFilters(p => ({ ...p, minTrust: parseInt(e.target.value) }))}
                className="w-full accent-green-500" />
            </div>
          </div>

          <div>
            <label className="block text-sm text-gray-400 mb-2">Filter by Skills</label>
            <div className="flex flex-wrap gap-2">
              {skills.map((skill) => (
                <button key={skill.id} onClick={() => toggleSkill(skill.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium transition-all ${
                    filters.selectedSkills.includes(skill.id)
                      ? 'bg-green-500 text-black'
                      : 'bg-[#1a1a1a] border border-[#222] text-gray-400 hover:border-green-500/30'
                  }`}>
                  {skill.name}
                </button>
              ))}
            </div>
          </div>

          <button onClick={() => runSearch()} disabled={searching}
            className="mt-4 px-6 py-2.5 bg-green-500 text-black font-semibold text-sm rounded-lg hover:brightness-110 transition-all disabled:opacity-50">
            {searching ? 'Searching...' : 'Search'}
          </button>
        </div>

        {/* Results */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-gray-400 text-sm">{students.length} student{students.length !== 1 ? 's' : ''} found</p>
        </div>

        {students.length === 0 ? (
          <div className="flex h-60 items-center justify-center rounded-2xl border border-dashed border-[#222]">
            <p className="text-gray-500">No students match your filters.</p>
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {students.map((student) => (
              <div key={student.id} className="rounded-xl border border-[#222] bg-[#111] p-5 hover:border-green-500/30 transition-all flex flex-col">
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
                  <button onClick={() => handleShortlist(student.id)}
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

                {student.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-4">
                    {student.skills.slice(0, 5).map((skill) => (
                      <span key={skill} className="px-2 py-0.5 bg-[#1a1a1a] border border-[#222] text-gray-400 text-xs rounded-full">
                        {skill}
                      </span>
                    ))}
                    {student.skills.length > 5 && (
                      <span className="px-2 py-0.5 text-gray-600 text-xs">+{student.skills.length - 5} more</span>
                    )}
                  </div>
                )}

                <div className="mt-auto pt-3 border-t border-[#222] flex items-center justify-between">
                  <span className="text-xs text-gray-600">{student.project_count} project{student.project_count !== 1 ? 's' : ''}</span>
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
      </main>
    </div>
  )
}