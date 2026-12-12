import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  CheckCircle2,
  Clock,
  MessageSquare,
  Plus,
  UserCheck,
} from 'lucide-react';
import type { NavModuleId, TaskCategory, UserRole, WorkflowTaskItem } from '../types/claims';
import { ROLE_PERMISSIONS } from '../utils/rbac';

interface TaskNotificationCentreProps {
  role: UserRole;
  tasks: WorkflowTaskItem[];
  onUpdateTaskStatus: (taskId: string, status: WorkflowTaskItem['status']) => void;
  onAssignTaskOwner: (taskId: string, assignedRole: UserRole, assignedUser: string) => void;
  onAddTaskComment: (taskId: string, text: string) => void;
  onCreateManualTask: (task: WorkflowTaskItem) => void;
  onOpenTaskTarget: (claimId: string, targetModule: NavModuleId) => void;
}

const ALL_CATEGORIES: TaskCategory[] = [
  'Missing documents',
  'Pending consent',
  'Pre-authorisation',
  'Clinical verification',
  'Billing completion',
  'Insurer queries',
  'Claim review',
  'Settlement',
  'Overdue tasks',
];

const ALL_ROLES = Object.keys(ROLE_PERMISSIONS) as UserRole[];

export function TaskNotificationCentre({
  role,
  tasks,
  onUpdateTaskStatus,
  onAssignTaskOwner,
  onAddTaskComment,
  onCreateManualTask,
  onOpenTaskTarget,
}: TaskNotificationCentreProps) {
  const [categoryFilter, setCategoryFilter] = useState<'All' | TaskCategory>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | WorkflowTaskItem['status']>('All');
  const [myRoleOnly, setMyRoleOnly] = useState(false);

  const [commentTaskId, setCommentTaskId] = useState<string | null>(null);
  const [commentDraft, setCommentDraft] = useState('');

  const [showNewTask, setShowNewTask] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newClaimId, setNewClaimId] = useState('CLM-IN-2026-0103');
  const [newCat, setNewCat] = useState<TaskCategory>('Missing documents');
  const [newAssignedRole, setNewAssignedRole] = useState<UserRole>(role);
  const [newDueDate, setNewDueDate] = useState('2026-12-15');

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (categoryFilter !== 'All' && t.category !== categoryFilter) return false;
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (myRoleOnly && t.assignedRole !== role) return false;
      return true;
    });
  }, [tasks, categoryFilter, statusFilter, myRoleOnly, role]);

  const counts = useMemo(() => {
    const open = tasks.filter((t) => t.status !== 'Completed').length;
    const overdue = tasks.filter((t) => t.overdue && t.status !== 'Completed').length;
    const myQueue = tasks.filter((t) => t.assignedRole === role && t.status !== 'Completed').length;
    return { open, overdue, myQueue };
  }, [tasks, role]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateManualTask({
      id: `TSK-MANUAL-${Date.now()}`,
      claimId: newClaimId.trim() || 'CLM-IN-2026-0103',
      patientId: 'PT-2026-1001',
      category: newCat,
      title: newTitle.trim(),
      description: `Created by ${role} in Task & Notification Centre.`,
      assignedRole: newAssignedRole,
      assignedUser: ROLE_PERMISSIONS[newAssignedRole].department,
      priority: 'High',
      status: 'Open',
      dueDate: newDueDate,
      overdue: newDueDate < '2026-12-12',
      targetModule: 'journey',
      comments: [],
    });
    setNewTitle('');
    setShowNewTask(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white/90 border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="text-xs font-semibold uppercase tracking-wider text-sky-700 mb-1">
            Live Operational Inbox · {role}
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 font-editorial">
            Task & Notification Centre
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
            Action queue synchronized across missing documents, ABDM consent, pre-authorisation, clinical verification, billing, queries, and settlement.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewTask((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-sky-700 text-white text-xs font-semibold hover:bg-sky-800 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          New Action Task
        </button>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Total Open / Active Tasks</div>
            <div className="text-2xl font-bold font-mono text-slate-900 mt-0.5">{counts.open}</div>
          </div>
          <Bell className="w-6 h-6 text-sky-600" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-slate-500">Assigned to {role}</div>
            <div className="text-2xl font-bold font-mono text-emerald-700 mt-0.5">
              {counts.myQueue}
            </div>
          </div>
          <UserCheck className="w-6 h-6 text-emerald-600" />
        </div>
        <div className="bg-rose-50 border border-rose-200 rounded-xl p-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-rose-800 font-semibold">Overdue Action Items</div>
            <div className="text-2xl font-bold font-mono text-rose-800 mt-0.5">{counts.overdue}</div>
          </div>
          <AlertTriangle className="w-6 h-6 text-rose-600" />
        </div>
      </div>

      {showNewTask && (
        <form
          onSubmit={handleCreateSubmit}
          className="bg-white border border-sky-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end text-xs"
        >
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g. Verify implant invoice serial number"
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Category</label>
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as TaskCategory)}
              className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            >
              {ALL_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Claim ID & Owner</label>
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                value={newClaimId}
                onChange={(e) => setNewClaimId(e.target.value)}
                className="px-2 py-2 font-mono bg-slate-50 border border-slate-200 rounded-lg"
              />
              <select
                value={newAssignedRole}
                onChange={(e) => setNewAssignedRole(e.target.value as UserRole)}
                className="px-1.5 py-2 bg-slate-50 border border-slate-200 rounded-lg"
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex gap-2">
            <input
              type="date"
              value={newDueDate}
              onChange={(e) => setNewDueDate(e.target.value)}
              className="flex-1 px-2 py-2 bg-slate-50 border border-slate-200 rounded-lg"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white font-semibold hover:bg-emerald-800 cursor-pointer"
            >
              Create
            </button>
          </div>
        </form>
      )}

      {/* Filter Bar */}
      <div className="bg-white/90 border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('All')}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              categoryFilter === 'All'
                ? 'bg-sky-700 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All ({tasks.length})
          </button>
          {ALL_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1.5 rounded-lg font-medium cursor-pointer ${
                categoryFilter === cat
                  ? 'bg-sky-700 text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-1.5 font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={myRoleOnly}
              onChange={(e) => setMyRoleOnly(e.target.checked)}
              className="accent-sky-700"
            />
            Only {role}
          </label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'All' | WorkflowTaskItem['status'])}
            className="px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
          >
            <option value="All">All Statuses</option>
            <option value="Open">Open</option>
            <option value="In Progress">In Progress</option>
            <option value="Completed">Completed</option>
          </select>
        </div>
      </div>

      {/* Task Cards */}
      <div className="space-y-3">
        {filteredTasks.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
            No tasks match your active filters.
          </div>
        ) : (
          filteredTasks.map((t) => (
            <div
              key={t.id}
              className={`bg-white/90 border rounded-2xl p-4 space-y-3 text-xs ${
                t.overdue && t.status !== 'Completed'
                  ? 'border-rose-300 bg-rose-50/30'
                  : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-semibold text-sky-800">{t.claimId}</span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[11px]">
                      {t.category}
                    </span>
                    {t.overdue && t.status !== 'Completed' && (
                      <span className="px-2 py-0.5 rounded bg-rose-100 text-rose-800 font-semibold text-[11px]">
                        Overdue ({t.dueDate})
                      </span>
                    )}
                  </div>
                  <div className="text-sm font-bold text-slate-900">{t.title}</div>
                  <div className="text-slate-600">{t.description}</div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Task assigned role"
                    value={t.assignedRole}
                    onChange={(e) =>
                      onAssignTaskOwner(t.id, e.target.value as UserRole, e.target.value)
                    }
                    className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] font-medium"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r} value={r}>
                        Owner: {r}
                      </option>
                    ))}
                  </select>

                  <select
                    aria-label="Task status"
                    value={t.status}
                    onChange={(e) =>
                      onUpdateTaskStatus(t.id, e.target.value as WorkflowTaskItem['status'])
                    }
                    className={`px-2.5 py-1.5 border rounded-lg text-[11px] font-semibold ${
                      t.status === 'Completed'
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : t.status === 'In Progress'
                        ? 'bg-sky-50 border-sky-200 text-sky-800'
                        : 'bg-amber-50 border-amber-200 text-amber-800'
                    }`}
                  >
                    <option value="Open">Open</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Completed">Completed</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => onOpenTaskTarget(t.claimId, t.targetModule)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-900 text-white font-semibold hover:bg-slate-800 cursor-pointer"
                  >
                    Open Module
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px] text-slate-500">
                <div className="flex items-center gap-3">
                  <span className="inline-flex items-center gap-1">
                    {t.status === 'Completed' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <Clock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                    Due: <strong className="font-mono">{t.dueDate}</strong>
                  </span>
                  <span>Assignee: {t.assignedUser}</span>
                </div>

                <button
                  type="button"
                  onClick={() => setCommentTaskId(commentTaskId === t.id ? null : t.id)}
                  className="inline-flex items-center gap-1 text-sky-700 font-semibold hover:underline cursor-pointer"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  Comments ({t.comments.length})
                </button>
              </div>

              {t.comments.length > 0 && (
                <div className="space-y-1 bg-slate-50 rounded-lg p-2.5 border border-slate-200">
                  {t.comments.map((cm) => (
                    <div key={cm.id} className="text-[11px] text-slate-700">
                      <strong className="text-slate-900">{cm.authorRole}</strong>{' '}
                      <span className="text-slate-400 font-mono">({cm.timestamp})</span>: {cm.text}
                    </div>
                  ))}
                </div>
              )}

              {commentTaskId === t.id && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={commentDraft}
                    onChange={(e) => setCommentDraft(e.target.value)}
                    placeholder="Add internal coordination comment..."
                    className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!commentDraft.trim()) return;
                      onAddTaskComment(t.id, commentDraft.trim());
                      setCommentDraft('');
                      setCommentTaskId(null);
                    }}
                    className="px-3 py-1.5 rounded-lg bg-sky-700 text-white font-semibold cursor-pointer"
                  >
                    Post
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
