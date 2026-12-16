import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import jcpLogo from './assets/jcp-logo.jpg'

type Season = { id: number; name: string; start_date: string | null; end_date: string | null; is_active: number }
type CatalogRequirement = {
  id: number; name: string; description: string | null; instructions_url: string | null
  requires_artifact: number; requirement_type: 'standard' | 'background_check'; is_required: number; is_active: number
}
type SeasonRequirement = CatalogRequirement & {
  season_id: number; requirement_id: number; applies_to_all_roles: number; roles: string[]
}
type ComplianceRecord = {
  id: number; status: string; expiration_date: string | null; notes: string | null
  document_id: number | null; original_filename: string | null; content_type: string | null; document_status: string | null
}
type PersonalRequirement = SeasonRequirement & { record: ComplianceRecord | null }
type ReviewRecord = {
  id: number; person_id: number; first_name: string; last_name: string; email: string | null
  requirement_name: string; document_id: number | null; original_filename: string | null
  content_type: string | null; requirement_type: string; notes: string | null
}
type Role = { role_code: string; role_name: string }
type ReviewerPerson = { id: number; first_name: string; last_name: string; email: string | null; background_requirement_ids: number[] }
type DocumentPreview = { id: number; name: string; contentType: string }

type Props = { name: string | null; roles: string[]; onHome: () => void }

async function requestJson(url: string, init?: RequestInit) {
  const response = await fetch(url, init)
  const data = await response.json()
  if (!response.ok || !data.success) throw new Error(data.error || 'Unable to complete compliance request.')
  return data
}

function displayStatus(status?: string | null) {
  return status ? status.replaceAll('_', ' ').replace(/\b\w/g, letter => letter.toUpperCase()) : 'Not submitted'
}

export default function CompliancePortal({ name, roles, onHome }: Props) {
  const isAdmin = roles.includes('compliance_admin') || roles.includes('league_officer')
  const isReviewer = isAdmin || roles.includes('compliance_reviewer')
  const [section, setSection] = useState<'mine' | 'review' | 'requirements'>('mine')
  const [seasons, setSeasons] = useState<Season[]>([])
  const [seasonId, setSeasonId] = useState('')
  const [personalRequirements, setPersonalRequirements] = useState<PersonalRequirement[]>([])
  const [catalog, setCatalog] = useState<CatalogRequirement[]>([])
  const [seasonRequirements, setSeasonRequirements] = useState<SeasonRequirement[]>([])
  const [roleCatalog, setRoleCatalog] = useState<Role[]>([])
  const [reviewRecords, setReviewRecords] = useState<ReviewRecord[]>([])
  const [reviewCount, setReviewCount] = useState(0)
  const [documentPreview, setDocumentPreview] = useState<DocumentPreview | null>(null)
  const [reviewPeople, setReviewPeople] = useState<ReviewerPerson[]>([])
  const [backgroundRequirements, setBackgroundRequirements] = useState<Array<{ id: number; name: string }>>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const [editingCatalogId, setEditingCatalogId] = useState<number | null>(null)
  const [catalogName, setCatalogName] = useState('')
  const [catalogDescription, setCatalogDescription] = useState('')
  const [catalogUrl, setCatalogUrl] = useState('')
  const [catalogRequiresArtifact, setCatalogRequiresArtifact] = useState(true)
  const [catalogType, setCatalogType] = useState<'standard' | 'background_check'>('standard')
  const [catalogActive, setCatalogActive] = useState(true)
  const [selectedCatalogId, setSelectedCatalogId] = useState('')
  const [appliesToAllRoles, setAppliesToAllRoles] = useState(true)
  const [selectedRoles, setSelectedRoles] = useState<string[]>([])
  const [seasonRequirementRequired, setSeasonRequirementRequired] = useState(true)
  const [seasonRequirementActive, setSeasonRequirementActive] = useState(true)
  const [editingSeasonRequirementId, setEditingSeasonRequirementId] = useState<number | null>(null)
  const [uploadingId, setUploadingId] = useState<number | null>(null)
  const [backgroundPersonId, setBackgroundPersonId] = useState('')
  const [backgroundRequirementId, setBackgroundRequirementId] = useState('')
  const [backgroundExpiration, setBackgroundExpiration] = useState('')
  const eligibleBackgroundRequirements = backgroundRequirements.filter(requirement =>
    reviewPeople.find(person => String(person.id) === backgroundPersonId)?.background_requirement_ids.includes(requirement.id)
  )

  async function refreshReviewCount() {
    if (!isReviewer) return
    try {
      const data = await requestJson('/api/compliance/review-count')
      setReviewCount(Number(data.count) || 0)
    } catch {
      // A temporary count failure should not block access to the review queue.
    }
  }

  useEffect(() => {
    if (!isReviewer) return
    void refreshReviewCount()
    const interval = window.setInterval(() => void refreshReviewCount(), 60_000)
    return () => window.clearInterval(interval)
  }, [isReviewer])

  useEffect(() => {
    let cancelled = false
    async function loadSeasons() {
      try {
        const data = await requestJson('/api/compliance/seasons')
        if (cancelled) return
        const results = data.seasons as Season[]
        setSeasons(results)
        const initial = results.find(season => season.is_active === 1) || results[0]
        if (initial && !seasonId) setSeasonId(String(initial.id))
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load seasons.')
      }
    }
    void loadSeasons()
    return () => { cancelled = true }
  }, [])

  async function loadCurrentSection() {
    if (!seasonId) return
    setLoading(true)
    setError('')
    try {
      if (section === 'mine') {
        const data = await requestJson(`/api/compliance/my-records?season_id=${seasonId}`)
        setPersonalRequirements(data.requirements as PersonalRequirement[])
      } else if (section === 'review') {
        const [queue, people] = await Promise.all([
          requestJson(`/api/compliance/review-queue?season_id=${seasonId}`),
          requestJson(`/api/compliance/review-queue/people?season_id=${seasonId}`),
        ])
        setReviewRecords(queue.records as ReviewRecord[])
        setReviewPeople(people.people as ReviewerPerson[])
        setBackgroundRequirements(people.background_requirements as Array<{ id: number; name: string }>)
      } else {
        const [catalogData, requirementsData, rolesData] = await Promise.all([
          requestJson('/api/compliance/catalog'),
          requestJson(`/api/compliance/requirements?season_id=${seasonId}`),
          requestJson('/api/compliance/role-catalog'),
        ])
        setCatalog(catalogData.requirements as CatalogRequirement[])
        setSeasonRequirements(requirementsData.requirements as SeasonRequirement[])
        setRoleCatalog(rolesData.roles as Role[])
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load compliance information.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void loadCurrentSection() }, [section, seasonId])

  function startCatalogEdit(item?: CatalogRequirement) {
    setEditingCatalogId(item?.id ?? null)
    setCatalogName(item?.name ?? '')
    setCatalogDescription(item?.description ?? '')
    setCatalogUrl(item?.instructions_url ?? '')
    setCatalogRequiresArtifact(item ? item.requires_artifact === 1 : true)
    setCatalogType(item?.requirement_type ?? 'standard')
    setCatalogActive(item ? item.is_active === 1 : true)
  }

  async function saveCatalog(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true); setError(''); setNotice('')
    try {
      await requestJson('/api/compliance/catalog', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingCatalogId ?? undefined, name: catalogName, description: catalogDescription,
          instructions_url: catalogUrl, requires_artifact: catalogRequiresArtifact,
          requirement_type: catalogType, is_active: catalogActive,
        }),
      })
      startCatalogEdit()
      setNotice('Requirement catalog saved.')
      await loadCurrentSection()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save catalog item.') }
    finally { setSaving(false) }
  }

  function startSeasonRequirementEdit(item?: SeasonRequirement) {
    setEditingSeasonRequirementId(item?.id ?? null)
    setSelectedCatalogId(item ? String(item.requirement_id) : '')
    setAppliesToAllRoles(item ? item.applies_to_all_roles === 1 : true)
    setSelectedRoles(item?.roles ?? [])
    setSeasonRequirementRequired(item ? item.is_required === 1 : true)
    setSeasonRequirementActive(item ? item.is_active === 1 : true)
  }

  async function saveSeasonRequirement(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!seasonId || !selectedCatalogId) return
    setSaving(true); setError(''); setNotice('')
    try {
      await requestJson('/api/compliance/requirements', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          season_id: Number(seasonId), requirement_id: Number(selectedCatalogId),
          is_required: seasonRequirementRequired, applies_to_all_roles: appliesToAllRoles,
          roles: selectedRoles, is_active: seasonRequirementActive,
        }),
      })
      startSeasonRequirementEdit()
      setNotice('Season requirement saved.')
      await loadCurrentSection()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save seasonal requirement.') }
    finally { setSaving(false) }
  }

  async function submitRequirement(event: FormEvent<HTMLFormElement>, requirement: PersonalRequirement) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)
    data.set('season_requirement_id', String(requirement.id))
    setUploadingId(requirement.id); setError(''); setNotice('')
    try {
      await requestJson('/api/compliance/my-records', { method: 'POST', body: data })
      setNotice(`${requirement.name} submitted for review.`)
      await loadCurrentSection()
      await refreshReviewCount()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to submit requirement.') }
    finally { setUploadingId(null) }
  }

  async function reviewRecord(record: ReviewRecord, decision: 'approved' | 'rejected') {
    const comments = window.prompt(decision === 'rejected' ? `Reason for rejecting ${record.first_name} ${record.last_name}'s ${record.requirement_name}:` : `Optional review note for ${record.first_name} ${record.last_name}'s ${record.requirement_name}:`)
    if (comments === null && decision === 'rejected') return
    setError(''); setNotice('')
    try {
      await requestJson(`/api/compliance/records/${record.id}/review`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision, comments: comments?.trim() || null }),
      })
      setNotice(`${record.requirement_name} marked ${decision}.`)
      await loadCurrentSection()
      await refreshReviewCount()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to save review decision.') }
  }

  async function saveBackgroundCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setSaving(true); setError(''); setNotice('')
    try {
      await requestJson('/api/compliance/background-check', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ person_id: Number(backgroundPersonId), season_requirement_id: Number(backgroundRequirementId), expiration_date: backgroundExpiration }),
      })
      setNotice('Background check recorded and approved.')
      setBackgroundExpiration('')
      await loadCurrentSection()
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to record background check.') }
    finally { setSaving(false) }
  }

  function openDocumentPreview(documentId: number, filename: string | null, contentType: string | null) {
    const type = contentType || ''
    if (!['application/pdf', 'image/jpeg', 'image/png'].includes(type)) return
    setDocumentPreview({ id: documentId, name: filename || 'Compliance document', contentType: type })
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand"><img src={jcpLogo} alt="JCP Soccer Logo" /><div><strong>JCP SOCCER</strong><span>COMPLIANCE PORTAL</span></div></div>
        <div className="sidebar-label">COMPLIANCE PORTAL</div>
        <button className={`nav-item ${section === 'mine' ? 'active' : ''}`} onClick={() => setSection('mine')}><span>✓</span> My Requirements</button>
        {isReviewer && <button className={`nav-item ${section === 'review' ? 'active' : ''}`} onClick={() => setSection('review')}><span>⌕</span> Review Queue{reviewCount > 0 && <span className="approval-badge" aria-label={`${reviewCount} submissions awaiting review`}>{reviewCount > 99 ? '99+' : reviewCount}</span>}</button>}
        {isAdmin && <button className={`nav-item ${section === 'requirements' ? 'active' : ''}`} onClick={() => setSection('requirements')}><span>⚙</span> Requirements</button>}
        <div className="sidebar-bottom"><button className="nav-item" onClick={onHome}>← Back to Home</button></div>
      </aside>
      <main className="admin-main">
        <header className="admin-topbar"><div><span className="breadcrumb">Compliance Portal / {section === 'mine' ? 'My Requirements' : section === 'review' ? 'Review Queue' : 'Requirements'}</span><h1>{section === 'mine' ? 'My Compliance' : section === 'review' ? 'Review Queue' : 'Requirement Management'}</h1></div><div className="admin-user">{name}</div></header>
        <div className="admin-content">
          {error && <div className="error-message">{error}</div>}
          {notice && <div className="compliance-notice" role="status">{notice}</div>}
          <section className="admin-intro compliance-intro">
            <div><h2>{section === 'mine' ? 'Season requirements' : section === 'review' ? 'League-wide submissions' : 'Configure compliance requirements'}</h2><p>{section === 'mine' ? 'Review requirements that apply to your assigned roles and submit proof when needed.' : section === 'review' ? 'Review submissions from people across the league.' : 'Maintain the shared catalog and select which requirements apply for each season.'}</p></div>
            <div className="form-group"><label htmlFor="compliance-season">Season</label><select id="compliance-season" value={seasonId} onChange={event => setSeasonId(event.target.value)}><option value="">Select a season...</option>{seasons.map(season => <option key={season.id} value={season.id}>{season.name}</option>)}</select></div>
          </section>
          {loading ? <div className="empty-message">Loading compliance information...</div> : null}

          {section === 'mine' && !loading && (
            <section className="season-section">
              {personalRequirements.length === 0 ? <div className="empty-message">No active compliance requirements apply to you for this season.</div> : <div className="season-list compliance-list">
                {personalRequirements.map(requirement => {
                  const record = requirement.record
                  const status = record?.status || 'missing'
                  const isBackground = requirement.requirement_type === 'background_check'
                  return <article className="season-card compliance-card" key={requirement.id}>
                    <div className="compliance-card-heading"><div><h3>{requirement.name}</h3><p>{requirement.is_required ? 'Required' : 'Optional'}{isBackground ? ' · Verified by Compliance Admin or Reviewer' : ''}</p></div><span className={`compliance-status status-${status}`}>{displayStatus(status)}</span></div>
                    {requirement.description && <p>{requirement.description}</p>}
                    {requirement.instructions_url && <p><a href={requirement.instructions_url} target="_blank" rel="noreferrer">Instructions and details</a></p>}
                    {record?.expiration_date && <p>Expiration date: <strong>{record.expiration_date}</strong></p>}
                    {record?.document_id && <div className="compliance-document-actions"><strong>{record.original_filename || 'Submitted document'}</strong>{record.content_type && ['application/pdf', 'image/jpeg', 'image/png'].includes(record.content_type) && <button type="button" className="btn-small btn-outline" onClick={() => openDocumentPreview(record.document_id!, record.original_filename, record.content_type)}>Preview</button>}<a href={`/api/compliance/documents/${record.document_id}?download=1`}>Download</a></div>}
                    {!isBackground && <form className="compliance-submit-form" onSubmit={event => void submitRequirement(event, requirement)}>
                      {requirement.requires_artifact === 1 && <label>Upload proof (PDF, JPEG, or PNG, up to 10 MB)<input type="file" name="file" accept="application/pdf,image/jpeg,image/png" required /></label>}
                      {requirement.requires_artifact !== 1 && <p className="form-help">No document is required. Submit this item for reviewer confirmation.</p>}
                      <label>Note (optional)<input name="notes" maxLength={1000} placeholder="Add a note for the reviewer" /></label>
                      <button className="btn-small btn-save" type="submit" disabled={uploadingId === requirement.id || status === 'approved'}>{uploadingId === requirement.id ? 'Submitting...' : status === 'approved' ? 'Approved' : 'Submit for Review'}</button>
                    </form>}
                  </article>
                })}
              </div>}
            </section>
          )}

          {section === 'requirements' && isAdmin && !loading && <>
            <section className="season-section">
              <div className="section-heading"><div><h2>Requirement Catalog</h2><p>Shared requirement names, guidance links, and proof settings.</p></div><button className="btn-small btn-gold" onClick={() => startCatalogEdit()}>Add Requirement</button></div>
              <form className="season-card compliance-form" onSubmit={event => void saveCatalog(event)}>
                <h3>{editingCatalogId ? 'Edit Catalog Item' : 'New Catalog Item'}</h3>
                <div className="form-grid">
                  <label>Requirement name<input required maxLength={120} value={catalogName} onChange={event => setCatalogName(event.target.value)} /></label>
                  <label>Requirement type<select value={catalogType} onChange={event => { const value = event.target.value as 'standard' | 'background_check'; setCatalogType(value); if (value === 'background_check') setCatalogRequiresArtifact(false) }}><option value="standard">Standard</option><option value="background_check">Background Check</option></select></label>
                  <label className="compliance-span">Instructions<textarea rows={3} value={catalogDescription} onChange={event => setCatalogDescription(event.target.value)} placeholder="Instructions shown to the person completing this requirement" /></label>
                  <label className="compliance-span">Instructions URL<input type="url" value={catalogUrl} onChange={event => setCatalogUrl(event.target.value)} placeholder="https://..." /></label>
                </div>
                {catalogType === 'standard' && <label className="compliance-inline"><input type="checkbox" checked={catalogRequiresArtifact} onChange={event => setCatalogRequiresArtifact(event.target.checked)} /> Requires an uploaded document</label>}
                <label className="compliance-inline"><input type="checkbox" checked={catalogActive} onChange={event => setCatalogActive(event.target.checked)} /> Active in the catalog</label>
                <div className="season-actions"><button className="btn-small btn-save" disabled={saving || !catalogName.trim()}>{saving ? 'Saving...' : 'Save Catalog Item'}</button><button className="btn-small btn-outline" type="button" onClick={() => startCatalogEdit()}>Clear</button></div>
              </form>
              <div className="season-list compliance-list">{catalog.map(item => <article className="season-card compliance-card" key={item.id}><div className="compliance-card-heading"><div><h3>{item.name}</h3><p>{item.requirement_type === 'background_check' ? 'Background check · expiration date entered by reviewer' : item.requires_artifact ? 'Document required' : 'No document required'}</p></div><span className={`compliance-status ${item.is_active ? 'status-approved' : 'status-inactive'}`}>{item.is_active ? 'Active' : 'Inactive'}</span></div>{item.description && <p>{item.description}</p>}{item.instructions_url && <a href={item.instructions_url} target="_blank" rel="noreferrer">Open instructions</a>}<div className="season-actions"><button className="btn-small btn-outline" onClick={() => startCatalogEdit(item)}>Edit</button></div></article>)}</div>
            </section>

            <section className="season-section">
              <div className="section-heading"><div><h2>Season Requirements</h2><p>Changes apply immediately; existing submissions remain on file.</p></div></div>
              <form className="season-card compliance-form" onSubmit={event => void saveSeasonRequirement(event)}>
                <h3>{editingSeasonRequirementId ? 'Edit Seasonal Requirement' : 'Add or Configure a Requirement'}</h3>
                <label>Catalog item<select required value={selectedCatalogId} onChange={event => setSelectedCatalogId(event.target.value)}><option value="">Select a catalog item...</option>{catalog.filter(item => item.is_active === 1).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
                <label className="compliance-inline"><input type="checkbox" checked={appliesToAllRoles} onChange={event => setAppliesToAllRoles(event.target.checked)} /> Applies to all roles, including roles added later</label>
                {!appliesToAllRoles && <div className="compliance-role-list">{roleCatalog.map(role => <label key={role.role_code}><input type="checkbox" checked={selectedRoles.includes(role.role_code)} onChange={event => setSelectedRoles(current => event.target.checked ? [...current, role.role_code] : current.filter(code => code !== role.role_code))} />{role.role_name}</label>)}</div>}
                <label className="compliance-inline"><input type="checkbox" checked={seasonRequirementRequired} onChange={event => setSeasonRequirementRequired(event.target.checked)} /> Required for selected roles</label>
                <label className="compliance-inline"><input type="checkbox" checked={seasonRequirementActive} onChange={event => setSeasonRequirementActive(event.target.checked)} /> Active for this season</label>
                <div className="season-actions"><button className="btn-small btn-save" disabled={saving || !seasonId || !selectedCatalogId || (!appliesToAllRoles && selectedRoles.length === 0)}>{saving ? 'Saving...' : 'Save Season Requirement'}</button><button className="btn-small btn-outline" type="button" onClick={() => startSeasonRequirementEdit()}>Clear</button></div>
              </form>
              {seasonRequirements.length === 0 ? <p className="empty-message">No requirements have been configured for this season.</p> : <div className="season-list compliance-list">{seasonRequirements.map(item => <article className="season-card compliance-card" key={item.id}><div className="compliance-card-heading"><div><h3>{item.name}</h3><p>{item.applies_to_all_roles ? 'All roles' : roleCatalog.filter(role => item.roles.includes(role.role_code)).map(role => role.role_name).join(', ') || item.roles.join(', ')} · {item.is_required ? 'Required' : 'Optional'}</p></div><span className={`compliance-status ${item.is_active ? 'status-approved' : 'status-inactive'}`}>{item.is_active ? 'Active' : 'Inactive'}</span></div><div className="season-actions"><button className="btn-small btn-outline" onClick={() => startSeasonRequirementEdit(item)}>Edit</button></div></article>)}</div>}
            </section>
          </>}

          {section === 'review' && isReviewer && !loading && <>
            <section className="season-section">
              <div className="section-heading"><div><h2>Pending Submissions</h2><p>{reviewRecords.length} item{reviewRecords.length === 1 ? '' : 's'} awaiting review across the league.</p></div></div>
              {reviewRecords.length === 0 ? <div className="empty-message">There are no submissions waiting for review.</div> : <div className="season-list compliance-list">{reviewRecords.map(record => <article className="season-card compliance-card" key={record.id}><div className="compliance-card-heading"><div><h3>{record.last_name}, {record.first_name} · {record.requirement_name}</h3><p>{record.email || 'No email on file'}{record.requirement_type === 'background_check' ? ' · Background check' : ''}</p></div><span className="compliance-status status-pending">Pending Review</span></div>{record.original_filename && record.document_id && <div className="compliance-document-actions"><strong>{record.original_filename}</strong>{record.content_type && ['application/pdf', 'image/jpeg', 'image/png'].includes(record.content_type) && <button type="button" className="btn-small btn-outline" onClick={() => openDocumentPreview(record.document_id!, record.original_filename, record.content_type)}>Preview</button>}<a href={`/api/compliance/documents/${record.document_id}?download=1`}>Download</a></div>}{record.notes && <p>{record.notes}</p>}<div className="season-actions"><button className="btn-small btn-save" onClick={() => void reviewRecord(record, 'approved')}>Approve</button><button className="btn-small btn-outline" onClick={() => void reviewRecord(record, 'rejected')}>Reject</button></div></article>)}</div>}
            </section>
            {backgroundRequirements.length > 0 && <section className="season-section">
              <div className="section-heading"><div><h2>Record Background Check</h2><p>A valid expiration date is the proof and approves the requirement automatically.</p></div></div>
              <form className="season-card compliance-form" onSubmit={event => void saveBackgroundCheck(event)}>
                <div className="form-grid"><label>Person<select required value={backgroundPersonId} onChange={event => { setBackgroundPersonId(event.target.value); setBackgroundRequirementId('') }}><option value="">Select a person...</option>{reviewPeople.filter(person => person.background_requirement_ids.length > 0).map(person => <option key={person.id} value={person.id}>{person.last_name}, {person.first_name}{person.email ? ` · ${person.email}` : ''}</option>)}</select></label><label>Background check requirement<select required value={backgroundRequirementId} onChange={event => setBackgroundRequirementId(event.target.value)}><option value="">Select requirement...</option>{eligibleBackgroundRequirements.map(requirement => <option key={requirement.id} value={requirement.id}>{requirement.name}</option>)}</select></label><label>Expiration date<input type="date" required min={new Date(Date.now() + 86400000).toISOString().slice(0, 10)} value={backgroundExpiration} onChange={event => setBackgroundExpiration(event.target.value)} /></label></div>
                <button className="btn-small btn-save" disabled={saving || !backgroundPersonId || !backgroundRequirementId || !backgroundExpiration}>{saving ? 'Saving...' : 'Record and Approve'}</button>
              </form>
            </section>}
          </>}
        </div>
      </main>
      {documentPreview && <div className="compliance-preview-backdrop" role="presentation" onClick={() => setDocumentPreview(null)}>
        <section className="compliance-preview-dialog" role="dialog" aria-modal="true" aria-label={`Preview ${documentPreview.name}`} onClick={event => event.stopPropagation()}>
          <header className="compliance-preview-header"><h2>{documentPreview.name}</h2><div><a className="btn-small btn-outline" href={`/api/compliance/documents/${documentPreview.id}?download=1`}>Download</a><button className="btn-small btn-outline" type="button" onClick={() => setDocumentPreview(null)}>Close</button></div></header>
          {documentPreview.contentType.startsWith('image/')
            ? <img className="compliance-preview-image" src={`/api/compliance/documents/${documentPreview.id}`} alt={documentPreview.name} />
            : <iframe className="compliance-preview-frame" src={`/api/compliance/documents/${documentPreview.id}`} title={`Preview ${documentPreview.name}`} />}
        </section>
      </div>}
    </div>
  )
}
