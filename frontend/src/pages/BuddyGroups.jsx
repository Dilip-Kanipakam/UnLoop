import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import ModulePage from '../components/ModulePage'

function formatDate(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  })
}

function getGroupGoal(group) {
  const percent = Number(group.weekly_goal_percent) || 0
  return Math.min(100, Math.max(0, percent))
}

function BuddyGroups() {
  const [user, setUser] = useState(null)
  const [groups, setGroups] = useState([])
  const [memberships, setMemberships] = useState([])
  const [directoryNames, setDirectoryNames] = useState({})
  const [loading, setLoading] = useState(true)
  const [errors, setErrors] = useState({})
  const [notice, setNotice] = useState(null)
  const [refreshVersion, setRefreshVersion] = useState(0)
  const [busyAction, setBusyAction] = useState('')
  const [createForm, setCreateForm] = useState({
    name: '',
    description: '',
    weeklyGoalPercent: '0'
  })
  const [editingGroupId, setEditingGroupId] = useState(null)
  const [editForm, setEditForm] = useState({
    name: '',
    description: '',
    weeklyGoalPercent: '0'
  })
  const navigate = useNavigate()

  useEffect(() => {
    let isActive = true

    async function loadGroups() {
      setLoading(true)
      setErrors({})

      try {
        const {
          data: { user: authenticatedUser },
          error: authError
        } = await supabase.auth.getUser()

        if (!isActive) return
        if (authError || !authenticatedUser) {
          navigate('/login', { replace: true })
          return
        }
        setUser(authenticatedUser)

        const [groupsResult, membershipsResult, directoryResult] =
          await Promise.all([
            supabase
              .from('buddy_groups')
              .select('id, name, description, weekly_goal_percent, created_by')
              .order('name', { ascending: true }),
            supabase
              .from('buddy_group_members')
              .select('group_id, user_id, role, joined_at')
              .order('joined_at', { ascending: true }),
            supabase
              .from('community_directory')
              .select('id, display_name')
          ])

        if (!isActive) return
        setGroups(groupsResult.data || [])
        setMemberships(membershipsResult.data || [])
        setDirectoryNames(
          Object.fromEntries(
            (directoryResult.data || []).map((member) => [
              member.id,
              member.display_name?.trim() || 'Community member'
            ])
          )
        )
        setErrors({
          groups: groupsResult.error,
          memberships: membershipsResult.error,
          directory: directoryResult.error
        })
      } catch {
        if (isActive) {
          setErrors({
            page: 'Buddy groups could not be loaded. Please try again.'
          })
        }
      } finally {
        if (isActive) setLoading(false)
      }
    }

    loadGroups()
    return () => {
      isActive = false
    }
  }, [navigate, refreshVersion])

  function refreshGroups() {
    setRefreshVersion((version) => version + 1)
  }

  function isCurrentMember(groupId) {
    return memberships.some(
      (membership) =>
        membership.group_id === groupId && membership.user_id === user?.id
    )
  }

  function getMemberDisplayName(memberId) {
    return directoryNames[memberId] || 'Community member'
  }

  async function joinGroup(groupId) {
    if (!user || busyAction) return
    if (isCurrentMember(groupId)) {
      setNotice({ type: 'info', text: 'You already belong to this group.' })
      return
    }

    setBusyAction(`join:${groupId}`)
    setNotice(null)
    try {
      const { error } = await supabase.from('buddy_group_members').insert({
        group_id: groupId,
        user_id: user.id
      })

      if (error?.code === '23505') {
        setNotice({
          type: 'info',
          text: 'You already belong to this group. Your list has been refreshed.'
        })
        refreshGroups()
      } else if (error) {
        setNotice({
          type: 'error',
          text: `Could not join this group: ${error.message}`
        })
      } else {
        setNotice({ type: 'success', text: 'You joined the group.' })
        refreshGroups()
      }
    } catch (error) {
      setNotice({
        type: 'error',
        text: `Could not join this group: ${error.message || 'Please try again.'}`
      })
    } finally {
      setBusyAction('')
    }
  }

  async function leaveGroup(groupId) {
    if (!user || busyAction || !isCurrentMember(groupId)) return

    setBusyAction(`leave:${groupId}`)
    setNotice(null)
    try {
      const { data, error } = await supabase
        .from('buddy_group_members')
        .delete()
        .eq('group_id', groupId)
        .eq('user_id', user.id)
        .select('group_id')

      if (error) {
        setNotice({
          type: 'error',
          text: `Could not leave this group: ${error.message}`
        })
      } else if (!data?.length) {
        setNotice({
          type: 'info',
          text: 'Your membership was already removed. The list has been refreshed.'
        })
        refreshGroups()
      } else {
        setNotice({ type: 'success', text: 'You left the group.' })
        refreshGroups()
      }
    } catch (error) {
      setNotice({
        type: 'error',
        text: `Could not leave this group: ${error.message || 'Please try again.'}`
      })
    } finally {
      setBusyAction('')
    }
  }

  async function createGroup(event) {
    event.preventDefault()
    if (!user || busyAction) return

    const name = createForm.name.trim()
    const description = createForm.description.trim()
    const weeklyGoalPercent = Number(createForm.weeklyGoalPercent)
    if (
      !name ||
      !Number.isInteger(weeklyGoalPercent) ||
      weeklyGoalPercent < 0 ||
      weeklyGoalPercent > 100
    ) {
      setNotice({
        type: 'error',
        text: 'Enter a group name and a whole-number weekly goal from 0 to 100.'
      })
      return
    }

    setBusyAction('create')
    setNotice(null)

    let createdGroup
    try {
      const { data, error } = await supabase
        .from('buddy_groups')
        .insert({
          name,
          description: description || null,
          weekly_goal_percent: weeklyGoalPercent,
          created_by: user.id
        })
        .select('id, name, description, weekly_goal_percent, created_by')
        .single()

      if (error) {
        setNotice({
          type: 'error',
          text: `Could not create the group: ${error.message}`
        })
        return
      }

      createdGroup = data
      setGroups((current) => [
        data,
        ...current.filter((group) => group.id !== data.id)
      ])
      setCreateForm({ name: '', description: '', weeklyGoalPercent: '0' })
    } catch (error) {
      setNotice({
        type: 'error',
        text: `Could not create the group: ${error.message || 'Please try again.'}`
      })
      return
    } finally {
      if (!createdGroup) setBusyAction('')
    }

    try {
      const { error } = await supabase.from('buddy_group_members').insert({
        group_id: createdGroup.id,
        user_id: user.id
      })

      if (error) {
        setNotice({
          type: 'error',
          recoveryGroupId: createdGroup.id,
          text: `The group was created, but your membership could not be added: ${error.message}. Use “Finish joining” on the group card to retry.`
        })
      } else {
        setNotice({
          type: 'success',
          text: 'Your group is ready, and you joined as its first member.'
        })
      }
    } catch (error) {
      setNotice({
        type: 'error',
        recoveryGroupId: createdGroup.id,
        text: `The group was created, but your membership could not be added: ${error.message || 'Please retry joining from the group card.'}`
      })
    } finally {
      setBusyAction('')
      refreshGroups()
    }
  }

  function startEditing(group) {
    setEditingGroupId(group.id)
    setEditForm({
      name: group.name,
      description: group.description || '',
      weeklyGoalPercent: String(group.weekly_goal_percent ?? 0)
    })
    setNotice(null)
  }

  async function saveGroup(event, group) {
    event.preventDefault()
    if (!user || busyAction || group.created_by !== user.id) return

    const name = editForm.name.trim()
    const description = editForm.description.trim()
    const weeklyGoalPercent = Number(editForm.weeklyGoalPercent)
    if (
      !name ||
      !Number.isInteger(weeklyGoalPercent) ||
      weeklyGoalPercent < 0 ||
      weeklyGoalPercent > 100
    ) {
      setNotice({
        type: 'error',
        text: 'Enter a group name and a whole-number weekly goal from 0 to 100.'
      })
      return
    }

    setBusyAction(`update:${group.id}`)
    setNotice(null)
    try {
      const { data, error } = await supabase
        .from('buddy_groups')
        .update({
          name,
          description: description || null,
          weekly_goal_percent: weeklyGoalPercent
        })
        .eq('id', group.id)
        .eq('created_by', user.id)
        .select('id, name, description, weekly_goal_percent, created_by')
        .maybeSingle()

      if (error) {
        setNotice({
          type: 'error',
          text: `Could not update this group: ${error.message}`
        })
      } else if (!data) {
        setNotice({
          type: 'error',
          text: 'The group was not updated. Confirm that you are its creator, then refresh and try again.'
        })
      } else {
        setGroups((current) =>
          current.map((item) => (item.id === data.id ? data : item))
        )
        setEditingGroupId(null)
        setNotice({ type: 'success', text: 'Group details updated.' })
      }
    } catch (error) {
      setNotice({
        type: 'error',
        text: `Could not update this group: ${error.message || 'Please try again.'}`
      })
    } finally {
      setBusyAction('')
    }
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F6F2EC]">
        <p className="font-semibold text-[#687C70]" role="status">
          Finding your community...
        </p>
      </div>
    )
  }

  return (
    <ModulePage
      eyebrow="GROW TOGETHER, AT YOUR OWN PACE"
      title="Buddy Groups"
      description="Find a group, set a shared weekly goal, and encourage one another. Personal check-ins and private progress are never shared here."
    >
      {notice && (
        <div
          role={notice.type === 'error' ? 'alert' : 'status'}
          className={`mb-6 rounded-2xl p-4 text-sm leading-relaxed ${
            notice.type === 'success'
              ? 'bg-[#E9EDE5] text-[#435849]'
              : notice.type === 'info'
                ? 'bg-[#F5EEE4] text-[#66574B]'
                : 'bg-[#F8E8E3] text-[#934C3D]'
          }`}
        >
          {notice.text}
        </div>
      )}

      {errors.page && (
        <div
          role="alert"
          className="mb-6 rounded-2xl bg-[#F8E8E3] p-4 text-sm text-[#934C3D]"
        >
          {errors.page}{' '}
          <button
            type="button"
            onClick={refreshGroups}
            className="font-semibold underline"
          >
            Try again
          </button>
        </div>
      )}

      <section className="mb-7 rounded-3xl border border-[#E9DED2] bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-5">
          <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
            START A SUPPORTIVE SPACE
          </p>
          <h2 className="mt-2 text-2xl font-bold">Create a buddy group</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#806F60]">
            Choose a name and a shared weekly goal. Keep goals general and
            supportive—never include private health information.
          </p>
        </div>
        <form onSubmit={createGroup} className="grid gap-4 md:grid-cols-2">
          <label className="text-sm font-semibold">
            Group name
            <input
              value={createForm.name}
              onChange={(event) =>
                setCreateForm((form) => ({ ...form, name: event.target.value }))
              }
              required
              className="mt-2 w-full rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 font-normal outline-none transition focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
              placeholder="A name for your group"
            />
          </label>
          <label className="text-sm font-semibold">
            Weekly goal (%)
            <input
              type="number"
              min="0"
              max="100"
              step="1"
              value={createForm.weeklyGoalPercent}
              onChange={(event) =>
                setCreateForm((form) => ({
                  ...form,
                  weeklyGoalPercent: event.target.value
                }))
              }
              className="mt-2 w-full rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 font-normal outline-none transition focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
            />
          </label>
          <label className="text-sm font-semibold md:col-span-2">
            Description <span className="font-normal text-[#89745E]">Optional</span>
            <textarea
              value={createForm.description}
              onChange={(event) =>
                setCreateForm((form) => ({
                  ...form,
                  description: event.target.value
                }))
              }
              rows={3}
              className="mt-2 w-full resize-y rounded-xl border border-[#E5DCD1] bg-[#FAF8F4] px-4 py-3 font-normal outline-none transition focus:border-[#687C70] focus:ring-2 focus:ring-[#687C70]/20"
              placeholder="What kind of encouragement will your group share?"
            />
          </label>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={Boolean(busyAction)}
              className="rounded-xl bg-[#687C70] px-6 py-3 font-semibold text-white transition hover:bg-[#526456] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {busyAction === 'create' ? 'Creating group...' : 'Create group'}
            </button>
          </div>
        </form>
      </section>

      {(errors.groups || errors.memberships || errors.directory) && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-[#E9DED2] bg-white p-4 text-sm text-[#934C3D]"
        >
          {errors.groups && (
            <p>Available groups could not be loaded: {errors.groups.message}</p>
          )}
          {errors.memberships && (
            <p>Group membership details could not be loaded: {errors.memberships.message}</p>
          )}
          {errors.directory && (
            <p>Creator or member names could not be loaded: {errors.directory.message}</p>
          )}
          <button
            type="button"
            onClick={refreshGroups}
            className="mt-2 font-semibold underline"
          >
            Refresh groups
          </button>
        </div>
      )}

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
              COMMUNITY GROUPS
            </p>
            <h2 className="mt-2 text-2xl font-bold">Find your people</h2>
          </div>
          <button
            type="button"
            onClick={refreshGroups}
            disabled={loading}
            className="rounded-full border border-[#D8CBBE] bg-white px-4 py-2 text-sm font-semibold text-[#526456] transition hover:bg-[#E9EDE5] disabled:opacity-60"
          >
            ↻ Refresh
          </button>
        </div>

        {errors.groups ? null : groups.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-[#CDBEAE] bg-white/70 px-6 py-12 text-center">
            <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#E9EDE5] text-2xl text-[#687C70]">
              ◌
            </span>
            <h3 className="mt-4 text-lg font-bold">No groups yet</h3>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#806F60]">
              Start a group above or come back later to see groups created by the community.
            </p>
          </div>
        ) : (
          <ul className="grid gap-5 lg:grid-cols-2">
            {groups.map((group) => {
              const isMember = isCurrentMember(group.id)
              const isCreator = group.created_by === user?.id
              const groupMembers = memberships.filter(
                (membership) => membership.group_id === group.id
              )
              const groupGoal = getGroupGoal(group)
              const isEditing = editingGroupId === group.id

              return (
                <li
                  key={group.id}
                  className="overflow-hidden rounded-3xl border border-[#E9DED2] bg-white shadow-sm"
                >
                  <div className="p-6 sm:p-7">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-bold tracking-[2px] text-[#89745E]">
                          {isMember ? 'YOUR GROUP' : 'OPEN TO JOIN'}
                        </p>
                        <h3 className="mt-2 break-words text-xl font-bold">
                          {group.name}
                        </h3>
                      </div>
                      <span className="rounded-full bg-[#E9EDE5] px-3 py-1.5 text-xs font-bold text-[#526456]">
                        {groupMembers.length} {groupMembers.length === 1 ? 'member' : 'members'}
                      </span>
                    </div>
                    {group.description && (
                      <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-[#806F60]">
                        {group.description}
                      </p>
                    )}
                    <p className="mt-4 text-xs text-[#89745E]">
                      Created by{' '}
                      <span className="font-semibold text-[#66574B]">
                        {getMemberDisplayName(group.created_by)}
                      </span>
                    </p>

                    <div className="mt-5 rounded-2xl bg-[#F6F2EC] p-4">
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-sm font-semibold">Weekly group goal</p>
                        <span className="text-sm font-bold text-[#526456]">
                          {group.weekly_goal_percent ?? 0}%
                        </span>
                      </div>
                      <div
                        className="mt-3 h-2 overflow-hidden rounded-full bg-[#E9DED2]"
                        role="progressbar"
                        aria-label={`${group.name} weekly group goal`}
                        aria-valuemin="0"
                        aria-valuemax="100"
                        aria-valuenow={groupGoal}
                      >
                        <div
                          className="h-full rounded-full bg-[#687C70] transition-all"
                          style={{ width: `${groupGoal}%` }}
                        />
                      </div>
                    </div>

                    <div className="mt-5">
                      <h4 className="text-sm font-bold">Group members</h4>
                      {errors.memberships ? (
                        <p className="mt-2 text-sm text-[#934C3D]">
                          Member list is unavailable.
                        </p>
                      ) : groupMembers.length === 0 ? (
                        <p className="mt-2 text-sm text-[#806F60]">
                          No members have joined yet.
                        </p>
                      ) : (
                        <ul className="mt-3 flex flex-wrap gap-2">
                          {groupMembers.map((membership) => (
                            <li
                              key={`${membership.group_id}-${membership.user_id}`}
                              className="rounded-full border border-[#E9DED2] bg-[#FCFBF9] px-3 py-1.5 text-xs text-[#66574B]"
                              title={
                                membership.joined_at
                                  ? `Joined ${formatDate(membership.joined_at)}`
                                  : undefined
                              }
                            >
                              {getMemberDisplayName(membership.user_id)}
                              {membership.user_id === group.created_by
                                ? ' · Creator'
                                : ''}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    {notice?.recoveryGroupId === group.id && !isMember && (
                      <p className="mt-4 rounded-xl bg-[#F5EEE4] p-3 text-xs leading-relaxed text-[#66574B]">
                        Your group exists, but membership needs to be completed.
                        Use the retry button below.
                      </p>
                    )}

                    <div className="mt-5 flex flex-wrap gap-2">
                      {isMember ? (
                        <>
                          <Link
                            to={`/buddy-groups/${group.id}/chat`}
                            className="rounded-xl bg-[#687C70] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#526456]"
                          >
                            Open group chat
                          </Link>
                          <button
                            type="button"
                            onClick={() => leaveGroup(group.id)}
                            disabled={Boolean(busyAction)}
                            className="rounded-xl border border-[#D8CBBE] px-4 py-2.5 text-sm font-semibold text-[#66574B] transition hover:bg-[#F6F2EC] disabled:opacity-60"
                          >
                            {busyAction === `leave:${group.id}`
                              ? 'Leaving...'
                              : 'Leave group'}
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => joinGroup(group.id)}
                          disabled={Boolean(busyAction)}
                          className="rounded-xl bg-[#687C70] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#526456] disabled:opacity-60"
                        >
                          {busyAction === `join:${group.id}`
                            ? 'Joining...'
                            : isCreator
                              ? 'Finish joining'
                              : 'Join group'}
                        </button>
                      )}
                      {isCreator && !isEditing && (
                        <button
                          type="button"
                          onClick={() => startEditing(group)}
                          className="rounded-xl border border-[#D8CBBE] px-4 py-2.5 text-sm font-semibold text-[#66574B] transition hover:bg-[#F6F2EC]"
                        >
                          Edit group
                        </button>
                      )}
                    </div>

                    {isCreator && isEditing && (
                      <form
                        onSubmit={(event) => saveGroup(event, group)}
                        className="mt-5 space-y-3 rounded-2xl border border-[#E9DED2] bg-[#FCFBF9] p-4"
                      >
                        <label className="block text-xs font-semibold">
                          Group name
                          <input
                            value={editForm.name}
                            onChange={(event) =>
                              setEditForm((form) => ({
                                ...form,
                                name: event.target.value
                              }))
                            }
                            required
                            className="mt-1.5 w-full rounded-lg border border-[#E5DCD1] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#687C70]"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Description
                          <textarea
                            value={editForm.description}
                            onChange={(event) =>
                              setEditForm((form) => ({
                                ...form,
                                description: event.target.value
                              }))
                            }
                            rows={2}
                            className="mt-1.5 w-full rounded-lg border border-[#E5DCD1] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#687C70]"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Weekly goal (%)
                          <input
                            type="number"
                            min="0"
                            max="100"
                            step="1"
                            value={editForm.weeklyGoalPercent}
                            onChange={(event) =>
                              setEditForm((form) => ({
                                ...form,
                                weeklyGoalPercent: event.target.value
                              }))
                            }
                            className="mt-1.5 w-full rounded-lg border border-[#E5DCD1] bg-white px-3 py-2 text-sm font-normal outline-none focus:border-[#687C70]"
                          />
                        </label>
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="submit"
                            disabled={Boolean(busyAction)}
                            className="rounded-lg bg-[#687C70] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#526456] disabled:opacity-60"
                          >
                            {busyAction === `update:${group.id}`
                              ? 'Saving...'
                              : 'Save changes'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingGroupId(null)}
                            disabled={Boolean(busyAction)}
                            className="rounded-lg border border-[#D8CBBE] px-4 py-2 text-xs font-semibold text-[#66574B] disabled:opacity-60"
                          >
                            Cancel
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <p className="mt-7 text-center text-xs leading-relaxed text-[#89745E]">
        Group goals are shared by the group. Personal check-ins, mission records,
        badges, and wellbeing ratings are not used in group progress.
      </p>
    </ModulePage>
  )
}

export default BuddyGroups
