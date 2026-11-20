
import { useEffect, useState } from 'react'
import jcpLogo from './assets/jcp-logo.jpg'
import './App.css'

type Season = {
  id: number
  name: string
  start_date: string | null
  end_date: string | null
  is_active: number
}

type Area = {
  id: number
  name: string
  is_active: number
  created_at: string
  team_count: number
}




type Division = {
  id: number
  name: string
  is_active: number
  sort_order: number
  active_team_count: number
}

type SeasonDivision = {
  id: number
  name: string
  division_is_active: number
  sort_order: number
  season_is_active: number
  assignment_id: number
  active_team_count: number
}

type Team = {
  id: number
  season_id: number
  name: string
  division_id: number
  division_name: string
  area_id: number
  area_name: string
  is_active: number
  created_at: string
}

type Person = {
  id: number
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  is_active: number
  active_team_assignment_count: number
  active_area_rep_assignment_count: number
}

type TeamAssignment = {
  assignment_id: number
  team_id: number
  role: string
  is_active: number
  team_name: string
  season_id: number
  season_name: string
  division_name: string
  area_name: string | null
}

type AreaAssignment = {
  assignment_id: number
  area_id: number
  season_id: number
  is_active: number
  area_name: string
  season_name: string
}



function App() {
  const [page, setPage] = useState<'home' | 'admin'>('home')
  const [adminSection, setAdminSection] = useState<'seasons' | 'areas' | 'divisions' | 'teams' | 'people'>('seasons')

  // Season state
  const [seasons, setSeasons] = useState<Season[]>([])
  const [loading, setLoading] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [editingSeason, setEditingSeason] = useState<Season | null>(null)
  const [saving, setSaving] = useState(false)

  const [name, setName] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Area state
  const [areas, setAreas] = useState<Area[]>([])
  const [areasLoading, setAreasLoading] = useState(false)
  const [showAreaForm, setShowAreaForm] = useState(false)
  const [editingArea, setEditingArea] = useState<Area | null>(null)
  const [areaName, setAreaName] = useState('')
  const [areaSaving, setAreaSaving] = useState(false)
  const [areaFilter, setAreaFilter] = useState<'all' | 'active' | 'inactive'>('all')

  const [error, setError] = useState('')



  // Division state
  const [divisions, setDivisions] = useState<Division[]>([])
  const [seasonDivisions, setSeasonDivisions] = useState<SeasonDivision[]>([])
  const [selectedSeasonId, setSelectedSeasonId] = useState('')
  const [divisionToAssign, setDivisionToAssign] = useState('')
  const [divisionsLoading, setDivisionsLoading] = useState(false)
  const [divisionSaving, setDivisionSaving] = useState(false)
  const [showDivisionForm, setShowDivisionForm] = useState(false)
  const [editingDivision, setEditingDivision] = useState<Division | null>(null)
  const [divisionName, setDivisionName] = useState('')

  // Team state
  const [teams, setTeams] = useState<Team[]>([])
  const [teamsLoading, setTeamsLoading] = useState(false)
  const [teamSaving, setTeamSaving] = useState(false)
  const [showTeamForm, setShowTeamForm] = useState(false)
  const [editingTeam, setEditingTeam] = useState<Team | null>(null)
  const [teamName, setTeamName] = useState('')
  const [teamDivisionId, setTeamDivisionId] = useState('')
  const [teamAreaId, setTeamAreaId] = useState('')
  const [teamFilterDivision, setTeamFilterDivision] = useState('all')
  const [teamFilterArea, setTeamFilterArea] = useState('all')
  const [teamFilterStatus, setTeamFilterStatus] = useState<'active' | 'inactive' | 'all'>('active')


  // People Directory state
  const [people, setPeople] = useState<Person[]>([])
  const [peopleLoading, setPeopleLoading] = useState(false)
  const [peopleSearch, setPeopleSearch] = useState('')
  const [peopleStatus, setPeopleStatus] = useState<'active' | 'inactive' | 'all'>('active')
  const [selectedPersonId, setSelectedPersonId] = useState<number | null>(null)
  const [selectedPerson, setSelectedPerson] = useState<Person | null>(null)
  const [personTeamAssignments, setPersonTeamAssignments] = useState<TeamAssignment[]>([])
  const [personAreaAssignments, setPersonAreaAssignments] = useState<AreaAssignment[]>([])
  const [personFormOpen, setPersonFormOpen] = useState(false)
  const [editingPerson, setEditingPerson] = useState<Person | null>(null)
  const [personFirstName, setPersonFirstName] = useState('')
  const [personLastName, setPersonLastName] = useState('')
  const [personEmail, setPersonEmail] = useState('')
  const [personPhone, setPersonPhone] = useState('')
  const [personSaving, setPersonSaving] = useState(false)
  const [assignmentTeamId, setAssignmentTeamId] = useState('')
  const [assignmentRole, setAssignmentRole] = useState('Head Coach')
  const [areaAssignmentId, setAreaAssignmentId] = useState('')
  const [areaAssignmentSeasonId, setAreaAssignmentSeasonId] = useState('')
  const [areaAssignmentSaving, setAreaAssignmentSaving] = useState(false)
  const [teamAssignmentSaving, setTeamAssignmentSaving] = useState(false)

  // Load seasons
  async function loadSeasons() {
    setLoading(true)
    setError('')

    try {
      const response = await fetch('/api/seasons')
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load seasons.')
      }

      setSeasons(data.seasons)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load seasons.')
    } finally {
      setLoading(false)
    }
  }

  // Load Areas
  async function loadAreas() {
    setAreasLoading(true)
    setError('')

    try {
      const response = await fetch('/api/areas')
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load Areas.')
      }

      setAreas(data.areas)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Areas.')
    } finally {
      setAreasLoading(false)
    }
  }

  // Load teams for the selected season
  async function loadTeams(seasonId: string) {
    if (!seasonId) {
      setTeams([])
      return
    }

    setTeamsLoading(true)
    setError('')

    try {
      const response = await fetch(`/api/teams?season_id=${seasonId}&include_inactive=true`)
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load teams.')
      }

      setTeams(data.teams)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load teams.')
    } finally {
      setTeamsLoading(false)
    }
  }

  
  async function loadPeople() {
    setPeopleLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (peopleStatus !== 'active') params.set('include_inactive', 'true')
      if (peopleSearch.trim()) params.set('search', peopleSearch.trim())
      const response = await fetch(`/api/people?${params.toString()}`)
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load people.')
      const results = data.people as Person[]
      setPeople(peopleStatus === 'inactive' ? results.filter(p => p.is_active !== 1) :
        peopleStatus === 'active' ? results.filter(p => p.is_active === 1) : results)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load people.')
    } finally {
      setPeopleLoading(false)
    }
  }

  async function loadPersonDetails(personId: number) {
    try {
      const response = await fetch(`/api/people/${personId}`)
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to load person details.')
      setSelectedPerson(data.person)
      setPersonTeamAssignments(data.team_assignments || [])
      setPersonAreaAssignments(data.area_assignments || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load person details.')
    }
  }

  function openAddPersonForm() {
    setEditingPerson(null)
    setPersonFirstName('')
    setPersonLastName('')
    setPersonEmail('')
    setPersonPhone('')
    setError('')
    setPersonFormOpen(true)
  }

  function openEditPersonForm(person: Person) {
    setEditingPerson(person)
    setPersonFirstName(person.first_name)
    setPersonLastName(person.last_name)
    setPersonEmail(person.email || '')
    setPersonPhone(person.phone || '')
    setError('')
    setPersonFormOpen(true)
  }

  async function savePerson(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setPersonSaving(true)
    setError('')
    try {
      const editing = editingPerson !== null
      const response = await fetch(editing ? `/api/people/${editingPerson.id}` : '/api/people', {
        method: editing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: personFirstName,
          last_name: personLastName,
          email: personEmail || null,
          phone: personPhone || null,
        }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to save person.')
      setPersonFormOpen(false)
      await loadPeople()
      if (data.person?.id) {
        setSelectedPersonId(data.person.id)
        await loadPersonDetails(data.person.id)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save person.')
    } finally {
      setPersonSaving(false)
    }
  }

  async function togglePersonStatus(person: Person) {
    const activating = person.is_active !== 1
    const action = activating ? 'activate' : 'deactivate'
    if (!window.confirm(`Are you sure you want to ${action} ${person.first_name} ${person.last_name}?`)) return
    try {
      const response = await fetch(`/api/people/${person.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: activating }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || `Unable to ${action} person.`)
      await loadPeople()
      if (selectedPersonId === person.id) await loadPersonDetails(person.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} person.`)
    }
  }

  async function addTeamAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedPersonId || !assignmentTeamId || !assignmentRole.trim()) return
    setTeamAssignmentSaving(true)
    try {
      const response = await fetch(`/api/people/${selectedPersonId}/team-assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ team_id: Number(assignmentTeamId), role: assignmentRole }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to assign team.')
      setAssignmentTeamId('')
      await loadPersonDetails(selectedPersonId)
      await loadPeople()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign team.')
    } finally {
      setTeamAssignmentSaving(false)
    }
  }

  async function toggleTeamAssignment(assignment: TeamAssignment) {
    if (!selectedPersonId) return
    try {
      const response = await fetch(`/api/people/${selectedPersonId}/team-assignments/${assignment.assignment_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: assignment.is_active !== 1 }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to update team assignment.')
      await loadPersonDetails(selectedPersonId)
      await loadPeople()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update team assignment.')
    }
  }

  async function saveAreaRepAssignment(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedPersonId || !areaAssignmentId || !areaAssignmentSeasonId) return
    setAreaAssignmentSaving(true)
    try {
      const response = await fetch(`/api/people/${selectedPersonId}/area-assignments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ area_id: Number(areaAssignmentId), season_id: Number(areaAssignmentSeasonId) }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to assign Area Rep.')
      setAreaAssignmentId('')
      await loadPersonDetails(selectedPersonId)
      await loadPeople()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign Area Rep.')
    } finally {
      setAreaAssignmentSaving(false)
    }
  }

  async function changeAreaRepArea(assignment: AreaAssignment, newAreaId: number) {
    if (!selectedPersonId || !newAreaId) return
    try {
      const response = await fetch(`/api/people/${selectedPersonId}/area-assignments/${assignment.assignment_id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ area_id: newAreaId }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to change Area.')
      await loadPersonDetails(selectedPersonId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to change Area.')
    }
  }

  async function toggleAreaRepAssignment(assignment: AreaAssignment) {
    if (!selectedPersonId) return
    try {
      const response = await fetch(`/api/people/${selectedPersonId}/area-assignments/${assignment.assignment_id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: assignment.is_active !== 1 }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) throw new Error(data.error || 'Unable to update Area Rep assignment.')
      await loadPersonDetails(selectedPersonId)
      await loadPeople()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update Area Rep assignment.')
    }
  }

  useEffect(() => {
    if (page === 'admin') {
      if (adminSection === 'seasons') {
        void loadSeasons()
      } else if (adminSection === 'areas') {
        void loadAreas()
      } else if (adminSection === 'divisions') {
        void loadDivisionData()
      } else if (adminSection === 'teams') {
        void loadDivisionData()
        void loadAreas()
      } else if (adminSection === 'people') {
        void loadPeople()
        void loadDivisionData()
        void loadAreas()
      }
    }
  }, [page, adminSection])

  useEffect(() => {
    if (page === 'admin' && adminSection === 'people') void loadPeople()
  }, [peopleSearch, peopleStatus])

  useEffect(() => {
    if (page === 'admin' && (adminSection === 'divisions' || adminSection === 'teams')) {
      void loadSeasonDivisions(selectedSeasonId)
    }
  }, [page, adminSection, selectedSeasonId])

  useEffect(() => {
    if (page === 'admin' && (adminSection === 'teams' || adminSection === 'people')) {
      void loadTeams(selectedSeasonId)
    }
  }, [page, adminSection, selectedSeasonId])




  // Load permanent divisions and seasons
  async function loadDivisionData() {
    setDivisionsLoading(true)
    setError('')

    try {
      const [seasonResponse, divisionResponse] = await Promise.all([
        fetch('/api/seasons'),
        fetch('/api/divisions'),
      ])

      const seasonData = await seasonResponse.json()
      const divisionData = await divisionResponse.json()

      if (!seasonResponse.ok || !seasonData.success) {
        throw new Error(seasonData.error || 'Unable to load seasons.')
      }

      if (!divisionResponse.ok || !divisionData.success) {
        throw new Error(divisionData.error || 'Unable to load divisions.')
      }

      setSeasons(seasonData.seasons)
      setDivisions(divisionData.divisions)

      const active = seasonData.seasons.find(
        (season: Season) => season.is_active === 1
      )

      const selected = seasonData.seasons.find(
        (season: Season) => String(season.id) === selectedSeasonId
      )

      if (!selected && active) {
        setSelectedSeasonId(String(active.id))
      } else if (!selected && seasonData.seasons.length > 0) {
        setSelectedSeasonId(String(seasonData.seasons[0].id))
      } else if (seasonData.seasons.length === 0) {
        setSelectedSeasonId('')
        setSeasonDivisions([])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load divisions.')
    } finally {
      setDivisionsLoading(false)
    }
  }

  // Load divisions assigned to the selected season
  async function loadSeasonDivisions(seasonId: string) {
    if (!seasonId) {
      setSeasonDivisions([])
      return
    }

    try {
      const response = await fetch(`/api/seasons/${seasonId}/divisions`)
      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to load season divisions.')
      }

      setSeasonDivisions(data.divisions)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load season divisions.')
    }
  }


  // Season functions
  function openAddForm() {
    setEditingSeason(null)
    setName('')
    setStartDate('')
    setEndDate('')
    setError('')
    setShowForm(true)
  }

  function openEditForm(season: Season) {
    setEditingSeason(season)
    setName(season.name)
    setStartDate(season.start_date || '')
    setEndDate(season.end_date || '')
    setError('')
    setShowForm(true)
  }

  async function saveSeason(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (startDate && endDate && endDate < startDate) {
      setError('The end date cannot be before the start date.')
      return
    }

    setSaving(true)
    setError('')

    try {
      const isEditing = editingSeason !== null
      const url = isEditing
        ? `/api/seasons/${editingSeason.id}`
        : '/api/seasons'

      const response = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          start_date: startDate || null,
          end_date: endDate || null,
        }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to save season.')
      }

      setShowForm(false)
      await loadSeasons()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save season.')
    } finally {
      setSaving(false)
    }
  }

  async function activateSeason(season: Season) {
    if (!window.confirm(`Make "${season.name}" the active season?`)) {
      return
    }

    setError('')

    try {
      const response = await fetch(
        `/api/seasons/${season.id}/activate`,
        { method: 'POST' }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to activate season.')
      }

      await loadSeasons()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to activate season.')
    }
  }

  function formatDate(date: string | null) {
    if (!date) return 'Not set'

    return new Date(`${date}T12:00:00`).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    })
  }

  // Area functions
  function openAddAreaForm() {
    setEditingArea(null)
    setAreaName('')
    setError('')
    setShowAreaForm(true)
  }

  function openEditAreaForm(area: Area) {
    setEditingArea(area)
    setAreaName(area.name)
    setError('')
    setShowAreaForm(true)
  }

  async function saveArea(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()

    setAreaSaving(true)
    setError('')

    try {
      const isEditing = editingArea !== null
      const url = isEditing
        ? `/api/areas/${editingArea.id}`
        : '/api/areas'

      const response = await fetch(url, {
        method: isEditing ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: areaName }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to save Area.')
      }

      setShowAreaForm(false)
      await loadAreas()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save Area.')
    } finally {
      setAreaSaving(false)
    }
  }

  async function toggleAreaStatus(area: Area) {
    const activating = area.is_active !== 1

    const action = activating ? 'activate' : 'deactivate'

    if (!window.confirm(`Are you sure you want to ${action} "${area.name}"?`)) {
      return
    }

    setError('')

    try {
      const response = await fetch(`/api/areas/${area.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: activating }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || `Unable to ${action} Area.`)
      }

      await loadAreas()
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} Area.`)
    }
  }

  
  // Open the Add Division form
  function openAddDivisionForm() {
    setEditingDivision(null)
    setDivisionName('')
    setError('')
    setShowDivisionForm(true)
  }

  // Open the Rename Division form
  function openEditDivisionForm(division: Division) {
    setEditingDivision(division)
    setDivisionName(division.name)
    setError('')
    setShowDivisionForm(true)
  }

  // Save a division
  async function saveDivision(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setDivisionSaving(true)
    setError('')

    try {
      const isEditing = editingDivision !== null

      const response = await fetch(
        isEditing ? `/api/divisions/${editingDivision.id}` : '/api/divisions',
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: divisionName }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to save division.')
      }

      setShowDivisionForm(false)
      await loadDivisionData()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save division.')
    } finally {
      setDivisionSaving(false)
    }
  }

  // Activate or deactivate a permanent division
  async function toggleDivisionStatus(division: Division) {
    const activating = division.is_active !== 1
    const action = activating ? 'activate' : 'deactivate'

    if (!window.confirm(`Are you sure you want to ${action} "${division.name}"?`)) {
      return
    }

    setError('')

    try {
      const response = await fetch(`/api/divisions/${division.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: activating }),
      })

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || `Unable to ${action} division.`)
      }

      await loadDivisionData()
      await loadSeasonDivisions(selectedSeasonId)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} division.`)
    }
  }

  // Add a division to the selected season
  async function assignDivisionToSeason() {
    if (!selectedSeasonId || !divisionToAssign) return

    setError('')

    try {
      const response = await fetch(
        `/api/seasons/${selectedSeasonId}/divisions`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ division_id: Number(divisionToAssign) }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to assign division.')
      }

      setDivisionToAssign('')
      await loadSeasonDivisions(selectedSeasonId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to assign division.')
    }
  }

  // Enable or disable a division for the selected season
  async function toggleSeasonDivision(division: SeasonDivision) {
    const activating = division.season_is_active !== 1
    const action = activating ? 'enable' : 'disable'

    if (!window.confirm(
      `Are you sure you want to ${action} "${division.name}" for this season?`
    )) {
      return
    }

    setError('')

    try {
      const response = await fetch(
        `/api/seasons/${selectedSeasonId}/divisions/${division.id}`,
        {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ is_active: activating }),
        }
      )

      const data = await response.json()

      if (!response.ok || !data.success) {
        throw new Error(data.error || `Unable to ${action} division.`)
      }

      await loadSeasonDivisions(selectedSeasonId)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} division.`)
    }
  }

  // Team functions
  function openAddTeamForm() {
    setEditingTeam(null)
    setTeamName('')
    setTeamDivisionId('')
    setTeamAreaId('')
    setError('')
    setShowTeamForm(true)
  }

  function openEditTeamForm(team: Team) {
    setEditingTeam(team)
    setTeamName(team.name)
    setTeamDivisionId(String(team.division_id))
    setTeamAreaId(String(team.area_id))
    setError('')
    setShowTeamForm(true)
  }

  async function saveTeam(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selectedSeasonId) {
      setError('Select a season before saving a team.')
      return
    }
    setTeamSaving(true)
    setError('')

    try {
      const isEditing = editingTeam !== null
      const response = await fetch(
        isEditing ? `/api/teams/${editingTeam.id}` : '/api/teams',
        {
          method: isEditing ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...(isEditing ? {} : { season_id: Number(selectedSeasonId) }),
            name: teamName,
            division_id: Number(teamDivisionId),
            area_id: Number(teamAreaId),
          }),
        }
      )
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || 'Unable to save team.')
      }
      setShowTeamForm(false)
      await loadTeams(selectedSeasonId)
      await loadDivisionData()
      await loadSeasonDivisions(selectedSeasonId)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save team.')
    } finally {
      setTeamSaving(false)
    }
  }

  async function toggleTeamStatus(team: Team) {
    const activating = team.is_active !== 1
    const action = activating ? 'activate' : 'deactivate'
    if (!window.confirm(`Are you sure you want to ${action} "${team.name}"?`)) return
    setError('')
    try {
      const response = await fetch(`/api/teams/${team.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_active: activating }),
      })
      const data = await response.json()
      if (!response.ok || !data.success) {
        throw new Error(data.error || `Unable to ${action} team.`)
      }
      await loadTeams(selectedSeasonId)
      await loadDivisionData()
      await loadSeasonDivisions(selectedSeasonId)
    } catch (err) {
      setError(err instanceof Error ? err.message : `Unable to ${action} team.`)
    }
  }

  const availableTeamDivisions = seasonDivisions.filter(
    (division) => division.division_is_active === 1 && division.season_is_active === 1
  )
  const activeAreas = areas.filter((area) => area.is_active === 1)
  const filteredTeams = teams.filter((team) => {
    if (teamFilterStatus === 'active' && team.is_active !== 1) return false
    if (teamFilterStatus === 'inactive' && team.is_active === 1) return false
    if (teamFilterDivision !== 'all' && String(team.division_id) !== teamFilterDivision) return false
    if (teamFilterArea !== 'all' && String(team.area_id) !== teamFilterArea) return false
    return true
  })
  const activeTeamCount = teams.filter((team) => team.is_active === 1).length
  const inactiveTeamCount = teams.length - activeTeamCount

  const assignedDivisionIds = seasonDivisions.map((division) => division.id)

  const availableDivisionsToAssign = divisions.filter(
    (division) =>
      division.is_active === 1 &&
      !assignedDivisionIds.includes(division.id)
  )


  const activeSeason = seasons.find((season) => season.is_active === 1)

  const activeAreaCount = areas.filter((area) => area.is_active === 1).length
  const inactiveAreaCount = areas.filter((area) => area.is_active !== 1).length

  const filteredAreas = areas.filter((area) => {
    if (areaFilter === 'active') return area.is_active === 1
    if (areaFilter === 'inactive') return area.is_active !== 1
    return true
  })

  // Home page
  if (page === 'home') {
    return (
      <div className="app">
        <header className="site-header">
          <div className="header-content">
            <img src={jcpLogo} alt="JCP Soccer Logo" className="jcp-logo" />
            <div className="header-title">
              <h1>JCP SOCCER</h1>
              <p>COACH & ADMINISTRATOR PORTAL</p>
            </div>
          </div>
        </header>

        <main className="main-content">
          <section className="welcome-section">
            <h2>Welcome to JCP Soccer</h2>
            <p>
              Your central hub for league administration, coaching resources,
              compliance tracking, and scheduling.
            </p>
          </section>

          <section className="portal-grid">
            <div className="portal-card">
              <div className="card-icon">⚽</div>
              <h3>Coach Portal</h3>
              <p>
                Access your team information, submit schedule requests,
                upload training certificates, and track your compliance.
              </p>
              <button className="btn btn-primary" disabled>
                Coach Portal - Coming Soon
              </button>
            </div>

            <div className="portal-card">
              <div className="card-icon">🛡️</div>
              <h3>Administrator Portal</h3>
              <p>
                Manage coaches, review compliance documents,
                monitor requirements, and administer league operations.
              </p>
              <button
                className="btn btn-gold"
                onClick={() => setPage('admin')}
              >
                Open Administrator Portal
              </button>
            </div>
          </section>

          <section className="resources-section">
            <h3>League Resources</h3>
            <p>
              Access coaching materials, league rules, announcements,
              and other important resources.
            </p>
          </section>
        </main>

        <footer className="site-footer">
          <p>JCP Soccer League</p>
          <p>Building Better Players, Coaches, and Communities</p>
        </footer>
      </div>
    )
  }

  // Administrator portal
  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <img src={jcpLogo} alt="JCP Soccer Logo" />
          <div>
            <strong>JCP SOCCER</strong>
            <span>ADMINISTRATION</span>
          </div>
        </div>

        <div className="sidebar-label">ADMINISTRATION</div>

        <button
          className={`nav-item ${adminSection === 'seasons' ? 'active' : ''}`}
          onClick={() => setAdminSection('seasons')}
        >
          <span>▦</span> Seasons
        </button>

        <button
          className={`nav-item ${adminSection === 'areas' ? 'active' : ''}`}
          onClick={() => setAdminSection('areas')}
        >
          <span>⌖</span> Areas
        </button>

        <button
          className={`nav-item ${adminSection === 'people' ? 'active' : ''}`}
          onClick={() => setAdminSection('people')}
        >
          <span>♙</span> People
        </button>


        <button
          className={`nav-item ${adminSection === 'divisions' ? 'active' : ''}`}
          onClick={() => setAdminSection('divisions')}
        >
          <span>⚽</span> Divisions
        </button>


        <button
          className={`nav-item ${adminSection === 'teams' ? 'active' : ''}`}
          onClick={() => setAdminSection('teams')}
        >
          <span>⚽</span> Teams
        </button>

        <button className="nav-item" disabled>
          <span>✓</span> Compliance
        </button>

        <button className="nav-item" disabled>
          <span>▣</span> Scheduling
        </button>

        <div className="sidebar-bottom">
          <button className="nav-item" onClick={() => setPage('home')}>
            ← Back to Home
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="breadcrumb">
              Administration / {
  adminSection === 'seasons'
    ? 'Seasons'
    : adminSection === 'areas'
      ? 'Areas'
      : adminSection === 'divisions'
        ? 'Divisions'
        : 'Teams'
}
            </span>
            <h1>
              {
  adminSection === 'seasons'
    ? 'Season Management'
    : adminSection === 'areas'
      ? 'Area Management'
      : adminSection === 'divisions'
        ? 'Division Management'
        : 'Team Management'
}
            </h1>
          </div>
          <div className="admin-user">JCP Administrator</div>
        </header>

        <div className="admin-content">
          {error && <div className="error-message">{error}</div>}

          {/* SEASON MANAGEMENT */}
          {adminSection === 'seasons' && (
            <>
              <section className="admin-intro">
                <div>
                  <h2>Manage League Seasons</h2>
                  <p>
                    Create and manage seasons, update dates, and select the
                    active season for league operations.
                  </p>
                </div>
                <button className="btn btn-gold add-season-btn" onClick={openAddForm}>
                  + Add Season
                </button>
              </section>

              <section className="active-season-panel">
                <div className="active-season-icon">✓</div>
                <div>
                  <span className="panel-label">CURRENT ACTIVE SEASON</span>
                  <h2>{activeSeason?.name || 'No active season selected'}</h2>
                  {activeSeason && (
                    <p>
                      {formatDate(activeSeason.start_date)} –{' '}
                      {formatDate(activeSeason.end_date)}
                    </p>
                  )}
                </div>
                <span className="active-pill">
                  {activeSeason ? 'ACTIVE' : 'NOT SET'}
                </span>
              </section>

              <section className="season-section">
                <div className="section-heading">
                  <div>
                    <h2>All Seasons</h2>
                    <p>Manage current and historical league seasons.</p>
                  </div>
                  <span className="season-count">{seasons.length} seasons</span>
                </div>

                {loading ? (
                  <p className="empty-message">Loading seasons...</p>
                ) : seasons.length === 0 ? (
                  <div className="empty-message">
                    No seasons found. Select Add Season to get started.
                  </div>
                ) : (
                  <div className="season-list">
                    {seasons.map((season) => (
                      <article className="season-card" key={season.id}>
                        <div className="season-details">
                          <div className="season-name-row">
                            <h3>{season.name}</h3>
                            {season.is_active === 1 ? (
                              <span className="active-pill">ACTIVE</span>
                            ) : (
                              <span className="inactive-pill">INACTIVE</span>
                            )}
                          </div>
                          <p>
                            {formatDate(season.start_date)} –{' '}
                            {formatDate(season.end_date)}
                          </p>
                        </div>

                        <div className="season-actions">
                          <button
                            className="btn-small btn-outline"
                            onClick={() => openEditForm(season)}
                          >
                            Edit
                          </button>

                          {season.is_active !== 1 && (
                            <button
                              className="btn-small btn-activate"
                              onClick={() => activateSeason(season)}
                            >
                              Set Active
                            </button>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <p className="admin-note">
                Historical seasons are retained so previous team, coach, and
                compliance records remain available.
              </p>
            </>
          )}

          {/* AREA MANAGEMENT */}
          {adminSection === 'areas' && (
            <>
              <section className="admin-intro">
                <div>
                  <h2>Manage League Areas</h2>
                  <p>
                    Create and manage the geographic Areas used to organize
                    teams and assign Area Representatives.
                  </p>
                </div>
                <button className="btn btn-gold add-season-btn" onClick={openAddAreaForm}>
                  + Add Area
                </button>
              </section>

              <section className="active-season-panel">
                <div className="active-season-icon">⌖</div>
                <div>
                  <span className="panel-label">AREA SUMMARY</span>
                  <h2>{activeAreaCount} Active Areas</h2>
                  <p>
                    {inactiveAreaCount} inactive Areas · {areas.length} total Areas
                  </p>
                </div>
              </section>

              <section className="season-section">
                <div className="section-heading">
                  <div>
                    <h2>League Areas</h2>
                    <p>
                      Areas are shared across seasons. Inactive Areas remain
                      available for historical records.
                    </p>
                  </div>
                  <span className="season-count">{filteredAreas.length} Areas</span>
                </div>

                <div className="area-filter">
                  <button
                    className={`btn-small ${areaFilter === 'all' ? 'btn-activate' : 'btn-outline'}`}
                    onClick={() => setAreaFilter('all')}
                  >
                    All Areas ({areas.length})
                  </button>
                  <button
                    className={`btn-small ${areaFilter === 'active' ? 'btn-activate' : 'btn-outline'}`}
                    onClick={() => setAreaFilter('active')}
                  >
                    Active ({activeAreaCount})
                  </button>
                  <button
                    className={`btn-small ${areaFilter === 'inactive' ? 'btn-activate' : 'btn-outline'}`}
                    onClick={() => setAreaFilter('inactive')}
                  >
                    Inactive ({inactiveAreaCount})
                  </button>
                </div>

                {areasLoading ? (
                  <p className="empty-message">Loading Areas...</p>
                ) : filteredAreas.length === 0 ? (
                  <div className="empty-message">
                    {areas.length === 0
                      ? 'No Areas have been created yet. Select Add Area to get started.'
                      : 'There are no Areas matching this filter.'}
                  </div>
                ) : (
                  <div className="season-list">
                    {filteredAreas.map((area) => (
                      <article className="season-card" key={area.id}>
                        <div className="season-details">
                          <div className="season-name-row">
                            <h3>{area.name}</h3>
                            {area.is_active === 1 ? (
                              <span className="active-pill">ACTIVE</span>
                            ) : (
                              <span className="inactive-pill">INACTIVE</span>
                            )}
                          </div>
                          <p>
                            {area.team_count} assigned team
                            {area.team_count === 1 ? '' : 's'}
                          </p>
                        </div>

                        <div className="season-actions">
                          <button
                            className="btn-small btn-outline"
                            onClick={() => openEditAreaForm(area)}
                          >
                            Rename
                          </button>

                          <button
                            className={`btn-small ${area.is_active === 1 ? 'btn-outline' : 'btn-activate'}`}
                            onClick={() => toggleAreaStatus(area)}
                          >
                            {area.is_active === 1 ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <p className="admin-note">
                Areas cannot be permanently deleted. Before deactivating an
                Area, any assigned teams must first be reassigned.
              </p>
            </>
          )}


          {/* DIVISION MANAGEMENT */}
          {adminSection === 'divisions' && (
            <>
              <section className="admin-intro">
                <div>
                  <h2>Manage League Divisions</h2>
                  <p>
                    Maintain the permanent division list and choose which
                    divisions are available for each season.
                  </p>
                </div>
                <button
                  className="btn btn-gold add-season-btn"
                  onClick={openAddDivisionForm}
                >
                  + Add Division
                </button>
              </section>

              <section className="season-section">
                <div className="section-heading">
                  <div>
                    <h2>Division Library</h2>
                    <p>
                      These are the permanent divisions used throughout the league.
                    </p>
                  </div>
                  <span className="season-count">
                    {divisions.length} divisions
                  </span>
                </div>

                {divisionsLoading ? (
                  <p className="empty-message">Loading divisions...</p>
                ) : divisions.length === 0 ? (
                  <div className="empty-message">
                    No divisions have been created.
                  </div>
                ) : (
                  <div className="season-list">
                    {divisions.map((division) => (
                      <article className="season-card" key={division.id}>
                        <div className="season-details">
                          <div className="season-name-row">
                            <h3>
                              {division.sort_order}. {division.name}
                            </h3>
                            {division.is_active === 1 ? (
                              <span className="active-pill">ACTIVE</span>
                            ) : (
                              <span className="inactive-pill">INACTIVE</span>
                            )}
                          </div>
                          <p>
                            {division.active_team_count} active team
                            {division.active_team_count === 1 ? '' : 's'}
                          </p>
                        </div>

                        <div className="season-actions">
                          <button
                            className="btn-small btn-outline"
                            onClick={() => openEditDivisionForm(division)}
                          >
                            Rename
                          </button>
                          <button
                            className={`btn-small ${
                              division.is_active === 1
                                ? 'btn-outline'
                                : 'btn-activate'
                            }`}
                            onClick={() => toggleDivisionStatus(division)}
                          >
                            {division.is_active === 1 ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <section className="season-section">
                <div className="section-heading">
                  <div>
                    <h2>Season Divisions</h2>
                    <p>
                      Choose which divisions are available for a particular season.
                    </p>
                  </div>
                </div>

                <div className="division-season-selector">
                  <label htmlFor="division-season">Select Season</label>
                  <select
                    id="division-season"
                    value={selectedSeasonId}
                    onChange={(event) => setSelectedSeasonId(event.target.value)}
                  >
                    {seasons.map((season) => (
                      <option key={season.id} value={season.id}>
                        {season.name}
                        {season.is_active === 1 ? ' (Active)' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {!selectedSeasonId ? (
                  <div className="empty-message">
                    Create a season before assigning divisions.
                  </div>
                ) : (
                  <>
                    <div className="division-assignment-controls">
                      <div>
                        <label htmlFor="division-to-assign">
                          Add an existing division to this season
                        </label>
                        <select
                          id="division-to-assign"
                          value={divisionToAssign}
                          onChange={(event) => setDivisionToAssign(event.target.value)}
                        >
                          <option value="">Select a division...</option>
                          {availableDivisionsToAssign.map((division) => (
                            <option key={division.id} value={division.id}>
                              {division.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        className="btn-small btn-save"
                        onClick={assignDivisionToSeason}
                        disabled={!divisionToAssign}
                      >
                        Add to Season
                      </button>
                    </div>

                    {seasonDivisions.length === 0 ? (
                      <div className="empty-message">
                        No divisions are assigned to this season yet.
                      </div>
                    ) : (
                      <div className="season-list">
                        {seasonDivisions.map((division) => (
                          <article
                            className="season-card"
                            key={division.assignment_id}
                          >
                            <div className="season-details">
                              <div className="season-name-row">
                                <h3>
                                  {division.sort_order}. {division.name}
                                </h3>
                                {division.season_is_active === 1 &&
                                division.division_is_active === 1 ? (
                                  <span className="active-pill">AVAILABLE</span>
                                ) : (
                                  <span className="inactive-pill">
                                    {division.division_is_active !== 1
                                      ? 'GLOBALLY INACTIVE'
                                      : 'DISABLED FOR SEASON'}
                                  </span>
                                )}
                              </div>
                              <p>
                                {division.active_team_count} active team
                                {division.active_team_count === 1 ? '' : 's'}
                              </p>
                            </div>

                            <div className="season-actions">
                              <button
                                className={`btn-small ${
                                  division.season_is_active === 1
                                    ? 'btn-outline'
                                    : 'btn-activate'
                                }`}
                                disabled={division.division_is_active !== 1}
                                onClick={() => toggleSeasonDivision(division)}
                              >
                                {division.season_is_active === 1
                                  ? 'Disable'
                                  : 'Enable'}
                              </button>
                            </div>
                          </article>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </section>

              <p className="admin-note">
                Deactivating a division in the library affects all seasons.
                Disabling a division for one season affects only that season.
                Historical records are retained.
              </p>
            </>
          )}

          {/* TEAM MANAGEMENT */}
          {adminSection === 'teams' && (
            <>
              <section className="admin-intro">
                <div>
                  <h2>Manage Season Teams</h2>
                  <p>Create teams, assign divisions and Areas, and maintain historical team records.</p>
                </div>
                <button
                  className="btn btn-gold add-season-btn"
                  onClick={openAddTeamForm}
                  disabled={!selectedSeasonId || availableTeamDivisions.length === 0 || activeAreas.length === 0}
                >
                  + Add Team
                </button>
              </section>

              <section className="active-season-panel">
                <div className="active-season-icon">⚽</div>
                <div>
                  <span className="panel-label">TEAM SUMMARY</span>
                  <h2>{activeTeamCount} Active Teams</h2>
                  <p>{inactiveTeamCount} inactive teams · {teams.length} total teams</p>
                </div>
                <span className="active-pill">{seasons.find((season) => String(season.id) === selectedSeasonId)?.name || 'NO SEASON'}</span>
              </section>

              <section className="season-section">
                <div className="section-heading">
                  <div>
                    <h2>Season Teams</h2>
                    <p>Choose a season and filter its teams by division, Area, and status.</p>
                  </div>
                  <span className="season-count">{filteredTeams.length} teams shown</span>
                </div>

                <div className="team-filter-grid">
                  <div>
                    <label htmlFor="team-season">Season</label>
                    <select id="team-season" value={selectedSeasonId} onChange={(event) => setSelectedSeasonId(event.target.value)}>
                      {seasons.map((season) => (
                        <option key={season.id} value={season.id}>{season.name}{season.is_active === 1 ? ' (Active)' : ''}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="team-division-filter">Division</label>
                    <select id="team-division-filter" value={teamFilterDivision} onChange={(event) => setTeamFilterDivision(event.target.value)}>
                      <option value="all">All Divisions</option>
                      {seasonDivisions.map((division) => <option key={division.id} value={division.id}>{division.name}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="team-area-filter">Area</label>
                    <select id="team-area-filter" value={teamFilterArea} onChange={(event) => setTeamFilterArea(event.target.value)}>
                      <option value="all">All Areas</option>
                      {areas.map((area) => <option key={area.id} value={area.id}>{area.name}{area.is_active !== 1 ? ' (Inactive)' : ''}</option>)}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="team-status-filter">Status</label>
                    <select id="team-status-filter" value={teamFilterStatus} onChange={(event) => setTeamFilterStatus(event.target.value as 'active' | 'inactive' | 'all')}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="all">All Statuses</option>
                    </select>
                  </div>
                </div>

                {teamsLoading || divisionsLoading || areasLoading ? (
                  <p className="empty-message">Loading teams...</p>
                ) : !selectedSeasonId ? (
                  <div className="empty-message">Create a season before adding teams.</div>
                ) : filteredTeams.length === 0 ? (
                  <div className="empty-message">
                    {teams.length === 0 ? 'No teams have been added to this season yet. Select Add Team to get started.' : 'No teams match the selected filters.'}
                  </div>
                ) : (
                  <div className="season-list">
                    {filteredTeams.map((team) => (
                      <article className="season-card" key={team.id}>
                        <div className="season-details">
                          <div className="season-name-row">
                            <h3>{team.name}</h3>
                            {team.is_active === 1 ? <span className="active-pill">ACTIVE</span> : <span className="inactive-pill">INACTIVE</span>}
                          </div>
                          <p>{team.division_name} · {team.area_name}</p>
                        </div>
                        <div className="season-actions">
                          <button className="btn-small btn-outline" onClick={() => openEditTeamForm(team)}>Edit</button>
                          <button
                            className={`btn-small ${team.is_active === 1 ? 'btn-outline' : 'btn-activate'}`}
                            onClick={() => toggleTeamStatus(team)}
                          >
                            {team.is_active === 1 ? 'Deactivate' : 'Activate'}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              <p className="admin-note">Teams are tied to the season in which they were created. Deactivating a team preserves its historical record.</p>
            </>
          )}

          {/* PEOPLE DIRECTORY */}
          {adminSection === 'people' && (
            <>
              <section className="admin-intro">
                <div>
                  <h2>Manage People & Volunteer Roles</h2>
                  <p>Maintain one profile per person, then manage their coaching and Area Representative assignments by season.</p>
                </div>
                <button className="btn btn-gold add-season-btn" onClick={openAddPersonForm}>+ Add Person</button>
              </section>

              <section className="season-section">
                <div className="section-heading">
                  <div>
                    <h2>People Directory</h2>
                    <p>People can have multiple team assignments and can also serve as Area Representatives.</p>
                  </div>
                  <span className="season-count">{people.length} people</span>
                </div>
                <div className="team-filter-grid">
                  <div>
                    <label htmlFor="people-search">Search</label>
                    <input id="people-search" value={peopleSearch} onChange={e => setPeopleSearch(e.target.value)} placeholder="Name or email" />
                  </div>
                  <div>
                    <label htmlFor="people-status">Status</label>
                    <select id="people-status" value={peopleStatus} onChange={e => setPeopleStatus(e.target.value as 'active' | 'inactive' | 'all')}>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                      <option value="all">All People</option>
                    </select>
                  </div>
                </div>

                {peopleLoading ? <p className="empty-message">Loading people...</p> : people.length === 0 ? (
                  <div className="empty-message">{peopleSearch ? 'No people match your search.' : 'No people found. Select Add Person to create the first profile.'}</div>
                ) : (
                  <div className="season-list">
                    {people.map(person => (
                      <article className="season-card" key={person.id} style={{ border: selectedPersonId === person.id ? '2px solid #c69a35' : undefined }}>
                        <div className="season-details">
                          <div className="season-name-row">
                            <h3>{person.last_name}, {person.first_name}</h3>
                            {person.is_active === 1 ? <span className="active-pill">ACTIVE</span> : <span className="inactive-pill">INACTIVE</span>}
                          </div>
                          <p>{person.email || 'No email'}{person.phone ? ` · ${person.phone}` : ''}</p>
                          <p>{person.active_team_assignment_count || 0} active team role(s) · {person.active_area_rep_assignment_count || 0} active Area Rep role(s)</p>
                        </div>
                        <div className="season-actions">
                          <button className="btn-small btn-outline" onClick={() => { setSelectedPersonId(person.id); void loadPersonDetails(person.id) }}>View</button>
                          <button className="btn-small btn-outline" onClick={() => openEditPersonForm(person)}>Edit</button>
                          <button className={`btn-small ${person.is_active === 1 ? 'btn-outline' : 'btn-activate'}`} onClick={() => void togglePersonStatus(person)}>{person.is_active === 1 ? 'Deactivate' : 'Activate'}</button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </section>

              {selectedPerson && (
                <section className="season-section">
                  <div className="section-heading">
                    <div>
                      <h2>{selectedPerson.first_name} {selectedPerson.last_name}</h2>
                      <p>{selectedPerson.email || 'No email address'}{selectedPerson.phone ? ` · ${selectedPerson.phone}` : ''}</p>
                    </div>
                    <button className="btn-small btn-outline" onClick={() => { setSelectedPersonId(null); setSelectedPerson(null); setPersonTeamAssignments([]); setPersonAreaAssignments([]) }}>Close Details</button>
                  </div>

                  <h3>Team Assignments</h3>
                  <form onSubmit={addTeamAssignment} className="division-assignment-controls">
                    <div>
                      <label htmlFor="assignment-team">Add to team</label>
                      <select id="assignment-team" value={assignmentTeamId} onChange={e => setAssignmentTeamId(e.target.value)} required>
                        <option value="">Select an active team...</option>
                        {teams.filter(t => t.is_active === 1).map(team => <option key={team.id} value={team.id}>{team.name} — {team.division_name} ({seasons.find(s => s.id === team.season_id)?.name || 'Season'})</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="assignment-role">Role</label>
                      <input id="assignment-role" value={assignmentRole} onChange={e => setAssignmentRole(e.target.value)} placeholder="Head Coach, Assistant Coach..." required />
                    </div>
                    <button className="btn-small btn-save" type="submit" disabled={teamAssignmentSaving || !assignmentTeamId || !assignmentRole.trim()}>{teamAssignmentSaving ? 'Adding...' : 'Add Team Role'}</button>
                  </form>

                  {personTeamAssignments.length === 0 ? <p className="empty-message">No team assignments yet.</p> : (
                    <div className="season-list">
                      {personTeamAssignments.map(a => (
                        <article className="season-card" key={a.assignment_id}>
                          <div className="season-details">
                            <div className="season-name-row"><h3>{a.team_name}</h3>{a.is_active === 1 ? <span className="active-pill">ACTIVE</span> : <span className="inactive-pill">INACTIVE</span>}</div>
                            <p>{a.role} · {a.division_name} · {a.area_name || 'No Area'} · {a.season_name}</p>
                          </div>
                          <div className="season-actions"><button className={`btn-small ${a.is_active === 1 ? 'btn-outline' : 'btn-activate'}`} onClick={() => void toggleTeamAssignment(a)}>{a.is_active === 1 ? 'Deactivate' : 'Reactivate'}</button></div>
                        </article>
                      ))}
                    </div>
                  )}

                  <h3 style={{ marginTop: '28px' }}>Area Representative Assignments</h3>
                  <form onSubmit={saveAreaRepAssignment} className="division-assignment-controls">
                    <div>
                      <label htmlFor="area-rep-area">Area</label>
                      <select id="area-rep-area" value={areaAssignmentId} onChange={e => setAreaAssignmentId(e.target.value)} required>
                        <option value="">Select an active Area...</option>
                        {activeAreas.map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="area-rep-season">Season</label>
                      <select id="area-rep-season" value={areaAssignmentSeasonId} onChange={e => setAreaAssignmentSeasonId(e.target.value)} required>
                        <option value="">Select a season...</option>
                        {seasons.map(season => <option key={season.id} value={season.id}>{season.name}</option>)}
                      </select>
                    </div>
                    <button className="btn-small btn-save" type="submit" disabled={areaAssignmentSaving || !areaAssignmentId || !areaAssignmentSeasonId}>{areaAssignmentSaving ? 'Adding...' : 'Add Area Rep'}</button>
                  </form>

                  {personAreaAssignments.length === 0 ? <p className="empty-message">No Area Rep assignments yet.</p> : (
                    <div className="season-list">
                      {personAreaAssignments.map(a => (
                        <article className="season-card" key={a.assignment_id}>
                          <div className="season-details">
                            <div className="season-name-row"><h3>{a.area_name} — {a.season_name}</h3>{a.is_active === 1 ? <span className="active-pill">ACTIVE</span> : <span className="inactive-pill">INACTIVE</span>}</div>
                            <label htmlFor={`area-change-${a.assignment_id}`}>Change Area</label>
                            <select id={`area-change-${a.assignment_id}`} value={a.area_id} onChange={e => void changeAreaRepArea(a, Number(e.target.value))}>
                              {areas.filter(area => area.is_active === 1).map(area => <option key={area.id} value={area.id}>{area.name}</option>)}
                            </select>
                          </div>
                          <div className="season-actions"><button className={`btn-small ${a.is_active === 1 ? 'btn-outline' : 'btn-activate'}`} onClick={() => void toggleAreaRepAssignment(a)}>{a.is_active === 1 ? 'Deactivate' : 'Reactivate'}</button></div>
                        </article>
                      ))}
                    </div>
                  )}
                  <p className="admin-note">Assignments are retained for historical seasons. Each person can have one Area Rep assignment per season; use Change Area to update that season's Area.</p>
                </section>
              )}
            </>
          )}

        </div>
      </main>

      {/* SEASON FORM */}
      {showForm && (
        <div className="modal-overlay">
          <div className="season-modal">
            <div className="modal-heading">
              <div>
                <h2>{editingSeason ? 'Edit Season' : 'Add Season'}</h2>
                <p>Enter the season name and dates below.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowForm(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveSeason}>
              <label htmlFor="season-name">Season Name</label>
              <input
                id="season-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Example: Spring 2027"
                required
                maxLength={100}
              />

              <div className="date-fields">
                <div>
                  <label htmlFor="start-date">Start Date</label>
                  <input
                    id="start-date"
                    type="date"
                    value={startDate}
                    onChange={(event) => setStartDate(event.target.value)}
                  />
                </div>
                <div>
                  <label htmlFor="end-date">End Date</label>
                  <input
                    id="end-date"
                    type="date"
                    value={endDate}
                    onChange={(event) => setEndDate(event.target.value)}
                  />
                </div>
              </div>

              <p className="form-note">
                You can use any season name, such as Spring 2027 or Fall 2027.
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-small btn-outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-small btn-save"
                  disabled={saving}
                >
                  {saving ? 'Saving...' : 'Save Season'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* AREA FORM */}
      {showAreaForm && (
        <div className="modal-overlay">
          <div className="season-modal">
            <div className="modal-heading">
              <div>
                <h2>{editingArea ? 'Rename Area' : 'Add Area'}</h2>
                <p>Enter the Area name below.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowAreaForm(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveArea}>
              <label htmlFor="area-name">Area Name</label>
              <input
                id="area-name"
                value={areaName}
                onChange={(event) => setAreaName(event.target.value)}
                placeholder="Enter Area name"
                required
                maxLength={100}
                autoFocus
              />

              <p className="form-note">
                Areas are shared across all seasons. Renaming an Area updates
                its name wherever it is used.
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-small btn-outline"
                  onClick={() => setShowAreaForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-small btn-save"
                  disabled={areaSaving}
                >
                  {areaSaving ? 'Saving...' : 'Save Area'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}


      {/* DIVISION FORM */}
      {showDivisionForm && (
        <div className="modal-overlay">
          <div className="season-modal">
            <div className="modal-heading">
              <div>
                <h2>{editingDivision ? 'Rename Division' : 'Add Division'}</h2>
                <p>Enter the division name below.</p>
              </div>
              <button
                className="modal-close"
                onClick={() => setShowDivisionForm(false)}
                aria-label="Close"
              >
                ×
              </button>
            </div>

            <form onSubmit={saveDivision}>
              <label htmlFor="division-name">Division Name</label>
              <input
                id="division-name"
                value={divisionName}
                onChange={(event) => setDivisionName(event.target.value)}
                placeholder="Enter division name"
                required
                maxLength={100}
                autoFocus
              />

              <p className="form-note">
                New divisions will be added after the existing divisions.
                You can assign them to individual seasons separately.
              </p>

              <div className="modal-actions">
                <button
                  type="button"
                  className="btn-small btn-outline"
                  onClick={() => setShowDivisionForm(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-small btn-save"
                  disabled={divisionSaving}
                >
                  {divisionSaving ? 'Saving...' : 'Save Division'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TEAM FORM */}
      {showTeamForm && (
        <div className="modal-overlay">
          <div className="season-modal">
            <div className="modal-heading">
              <div>
                <h2>{editingTeam ? 'Edit Team' : 'Add Team'}</h2>
                <p>{editingTeam ? 'Update the team name, division, or Area.' : 'Add a team to the selected season.'}</p>
              </div>
              <button className="modal-close" onClick={() => setShowTeamForm(false)} aria-label="Close">×</button>
            </div>

            <form onSubmit={saveTeam}>
              <label htmlFor="team-name">Team Name</label>
              <input
                id="team-name"
                value={teamName}
                onChange={(event) => setTeamName(event.target.value)}
                placeholder="Example: Frankfort"
                required
                maxLength={100}
                autoFocus
              />

              <label htmlFor="team-division">Division</label>
              <select id="team-division" value={teamDivisionId} onChange={(event) => setTeamDivisionId(event.target.value)} required>
                <option value="">Select a division...</option>
                {availableTeamDivisions.map((division) => (
                  <option key={division.id} value={division.id}>{division.name}</option>
                ))}
              </select>

              <label htmlFor="team-area">Area</label>
              <select id="team-area" value={teamAreaId} onChange={(event) => setTeamAreaId(event.target.value)} required>
                <option value="">Select an Area...</option>
                {activeAreas.map((area) => (
                  <option key={area.id} value={area.id}>{area.name}</option>
                ))}
              </select>

              <p className="form-note">
                Season: {seasons.find((season) => String(season.id) === selectedSeasonId)?.name || 'Not selected'}. Teams cannot be moved to another season after creation.
              </p>

              <div className="modal-actions">
                <button type="button" className="btn-small btn-outline" onClick={() => setShowTeamForm(false)}>Cancel</button>
                <button type="submit" className="btn-small btn-save" disabled={teamSaving || !teamName.trim() || !teamDivisionId || !teamAreaId}>
                  {teamSaving ? 'Saving...' : 'Save Team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* PERSON FORM */}
      {personFormOpen && (
        <div className="modal-overlay">
          <div className="season-modal">
            <div className="modal-heading">
              <div>
                <h2>{editingPerson ? 'Edit Person' : 'Add Person'}</h2>
                <p>Enter the person's contact information. Volunteer roles are managed separately.</p>
              </div>
              <button className="modal-close" onClick={() => setPersonFormOpen(false)} aria-label="Close">×</button>
            </div>
            <form onSubmit={savePerson}>
              <label htmlFor="person-first-name">First Name</label>
              <input id="person-first-name" value={personFirstName} onChange={e => setPersonFirstName(e.target.value)} required maxLength={100} autoFocus />
              <label htmlFor="person-last-name">Last Name</label>
              <input id="person-last-name" value={personLastName} onChange={e => setPersonLastName(e.target.value)} required maxLength={100} />
              <label htmlFor="person-email">Email</label>
              <input id="person-email" type="email" value={personEmail} onChange={e => setPersonEmail(e.target.value)} maxLength={255} />
              <label htmlFor="person-phone">Phone</label>
              <input id="person-phone" value={personPhone} onChange={e => setPersonPhone(e.target.value)} maxLength={50} />
              <p className="form-note">A person has one profile regardless of how many teams or volunteer roles they hold. Email and phone are optional.</p>
              <div className="modal-actions">
                <button type="button" className="btn-small btn-outline" onClick={() => setPersonFormOpen(false)}>Cancel</button>
                <button type="submit" className="btn-small btn-save" disabled={personSaving || !personFirstName.trim() || !personLastName.trim()}>{personSaving ? 'Saving...' : 'Save Person'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  )
}

export default App
