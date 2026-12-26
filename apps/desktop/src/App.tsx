import { useEffect, useState } from 'react'

import type { FormEvent } from 'react'
import type {
    FocusSessionDTO,
    ProjectDTO,
    RelationDTO,
    TaskDTO,
    TaskPriority,
    TaskStatus,
} from './electron'

import FocusPage from './features/focus/FocusPage'
import TaskDetailsPage from './features/tasks/TaskDetailsPage'
import TaskCompletionDialog from './features/tasks/TaskCompletionDialog'
import ProjectsPage from './features/projects/ProjectsPage'
import TodayPage from './features/today/TodayPage'

import './App.css'

type AppPage = 'today' | 'tasks' | 'focus' | 'task-details' | 'projects'

type DeadlineFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'none'

type TaskSort =
    | 'created_desc'
    | 'created_asc'
    | 'due_asc'
    | 'priority_desc'
    | 'title_asc'

interface TaskCompletionPrompt {
    task: TaskDTO
    incompleteTasks: TaskDTO[]
}

function formatDuration(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)

    if (hours > 0 && minutes > 0) {
        return `${hours} ч ${minutes} мин`
    }

    if (hours > 0) {
        return `${hours} ч`
    }

    if (minutes > 0) {
        return `${minutes} мин`
    }

    return `${totalSeconds} сек`
}

function getPriorityLabel(priority: TaskPriority): string {
    const labels: Record<TaskPriority, string> = {
        low: 'Низкий',
        medium: 'Средний',
        high: 'Высокий',
        urgent: 'Срочный',
    }

    return labels[priority]
}

function formatDueDate(value: string): string {
    const [year, month, day] = value.split('-').map(Number)

    return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(year, month - 1, day))
}

function getLocalDate(): string {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
}

function getIncompleteTaskDescendantsForConfirmation(
    parentTaskId: string,
    tasks: TaskDTO[],
    relations: RelationDTO[],
): TaskDTO[] {
    const taskById = new Map(
        tasks.map((task) => [task.id, task]),
    )

    const childrenByParent = new Map<string, string[]>()

    for (const relation of relations) {
        if (relation.type !== 'task_subtask') {
            continue
        }

        const children = childrenByParent.get(relation.sourceId) ?? []

        children.push(relation.targetId)

        childrenByParent.set(relation.sourceId, children)
    }

    const visited = new Set<string>([parentTaskId])
    const queue = [parentTaskId]
    const descendants: TaskDTO[] = []

    while (queue.length > 0) {
        const currentParentId = queue.shift()!
        const childIds = childrenByParent.get(currentParentId) ?? []

        for (const childId of childIds) {
            if (visited.has(childId)) {
                continue
            }

            visited.add(childId)

            const childTask = taskById.get(childId)

            if (!childTask) {
                continue
            }

            descendants.push(childTask)
            queue.push(childTask.id)
        }
    }

    return descendants.filter(
        (task) => task.status !== 'completed',
    )
}

function App() {
    const [tasks, setTasks] = useState<TaskDTO[]>([])
    const [focusSessions, setFocusSessions] = useState<FocusSessionDTO[]>([])
    const [projects, setProjects] = useState<ProjectDTO[]>([])

    const [taskProjectRelations, setTaskProjectRelations] = useState<RelationDTO[]>([])
    const [taskSubtaskRelations, setTaskSubtaskRelations] = useState<RelationDTO[]>([])

    const [searchQuery, setSearchQuery] = useState('')
    const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all')
    const [priorityFilter, setPriorityFilter] = useState<TaskPriority | 'all'>('all')
    const [deadlineFilter, setDeadlineFilter] = useState<DeadlineFilter>('all')
    const [sortBy, setSortBy] = useState<TaskSort>('created_desc')

    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')
    const [priority, setPriority] = useState<TaskPriority>('medium')
    const [dueDate, setDueDate] = useState('')
    const [estimatedHours, setEstimatedHours] = useState('')
    const [estimatedMinutes, setEstimatedMinutes] = useState('')
    const [selectedProjectId, setSelectedProjectId] = useState('')

    const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
    const [editTitle, setEditTitle] = useState('')
    const [editDescription, setEditDescription] = useState('')
    const [editPriority, setEditPriority] = useState<TaskPriority>('medium')
    const [editDueDate, setEditDueDate] = useState('')
    const [editProjectId, setEditProjectId] = useState('')
    const [editEstimatedHours, setEditEstimatedHours] = useState('')
    const [editEstimatedMinutes, setEditEstimatedMinutes] = useState('')

    const [appVersion, setAppVersion] = useState('')
    const [currentPage, setCurrentPage] = useState<AppPage>('today')
    const [focusTaskId, setFocusTaskId] = useState<string | null>(null)
    const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)

    const [focusReturnPage, setFocusReturnPage] = useState<AppPage>('tasks')
    const [taskDetailsReturnPage, setTaskDetailsReturnPage] = useState<AppPage>('tasks')
    const [taskDetailsStack, setTaskDetailsStack] = useState<string[]>([])

    const [isLoading, setIsLoading] = useState(true)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [processingTaskId, setProcessingTaskId] = useState<string | null>(null)
    const [error, setError] = useState('')

    const [taskCompletionPrompt, setTaskCompletionPrompt] =
        useState<TaskCompletionPrompt | null>(null)

    useEffect(() => {
        async function initialize(): Promise<void> {
            try {
                const [
                    loadedTasks,
                    loadedSessions,
                    version,
                    loadedProjects,
                    loadedRelations,
                    loadedSubtaskRelations,
                ] = await Promise.all([
                    window.sephira.listTasks(),
                    window.sephira.listFocusSessions(),
                    window.sephira.getAppVersion(),
                    window.sephira.listProjects(),
                    window.sephira.listRelations({ type: 'task_project' }),
                    window.sephira.listRelations({ type: 'task_subtask' }),
                ])

                setTasks(loadedTasks)
                setFocusSessions(loadedSessions)
                setAppVersion(version)
                setProjects(loadedProjects)
                setTaskProjectRelations(loadedRelations)
                setTaskSubtaskRelations(loadedSubtaskRelations)
            } catch (caughtError) {
                setError(
                    caughtError instanceof Error
                        ? caughtError.message
                        : 'Не удалось загрузить данные',
                )
            } finally {
                setIsLoading(false)
            }
        }

        void initialize()
    }, [])

    async function updateTaskProjectRelation(
        taskId: string,
        projectId: string | null,
    ): Promise<void> {
        const existingRelations = await window.sephira.listRelations({
            entityId: taskId,
            type: 'task_project',
        })

        const taskRelations = existingRelations.filter(
            (relation) => relation.sourceId === taskId,
        )

        let relationToKeep = projectId
            ? taskRelations.find((relation) => relation.targetId === projectId)
            : undefined

        if (projectId && !relationToKeep) {
            relationToKeep = await window.sephira.createRelation({
                sourceId: taskId,
                targetId: projectId,
                type: 'task_project',
            })
        }

        for (const relation of taskRelations) {
            if (relation.id !== relationToKeep?.id) {
                await window.sephira.deleteRelation({ id: relation.id })
            }
        }

        setTaskProjectRelations(
            await window.sephira.listRelations({ type: 'task_project' }),
        )
    }

    async function handleCreateTask(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault()

        const normalizedTitle = title.trim()

        if (!normalizedTitle || isSubmitting) return

        const hours = estimatedHours.trim() === '' ? 0 : Number(estimatedHours)
        const minutes = estimatedMinutes.trim() === '' ? 0 : Number(estimatedMinutes)

        if (
            !Number.isSafeInteger(hours) ||
            hours < 0 ||
            !Number.isSafeInteger(minutes) ||
            minutes < 0 ||
            minutes > 59
        ) {
            setError('Проверь плановое время задачи.')
            return
        }

        const estimatedDurationSeconds = hours * 3600 + minutes * 60

        if (!Number.isSafeInteger(estimatedDurationSeconds)) {
            setError('Указано слишком большое плановое время.')
            return
        }

        setIsSubmitting(true)
        setError('')

        try {
            const task = await window.sephira.createTask({
                title: normalizedTitle,
                description: description.trim() || undefined,
                priority,
                dueDate: dueDate || null,
                estimatedDurationSeconds:
                    estimatedDurationSeconds > 0
                        ? estimatedDurationSeconds
                        : null,
            })

            setTasks((currentTasks) => [task, ...currentTasks])
            setTitle('')
            setDescription('')
            setEstimatedHours('')
            setEstimatedMinutes('')
            setPriority('medium')
            setDueDate('')

            const projectId = selectedProjectId
            setSelectedProjectId('')

            if (projectId) {
                try {
                    await updateTaskProjectRelation(task.id, projectId)
                } catch (caughtError) {
                    setError(
                        `Задача создана, но не удалось назначить проект: ${caughtError instanceof Error
                            ? caughtError.message
                            : 'неизвестная ошибка'
                        }`,
                    )
                }
            }
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось создать задачу',
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    function startEditingTask(task: TaskDTO): void {
        const estimate = task.estimatedDurationSeconds ?? 0

        setEditingTaskId(task.id)
        setEditTitle(task.title)
        setEditDescription(task.description)
        setEditPriority(task.priority)
        setEditDueDate(task.dueDate ?? '')

        setEditProjectId(
            taskProjectRelations.find(
                (relation) =>
                    relation.sourceId === task.id &&
                    relation.type === 'task_project',
            )?.targetId ?? '',
        )

        setEditEstimatedHours(
            estimate > 0 ? String(Math.floor(estimate / 3600)) : '',
        )

        setEditEstimatedMinutes(
            estimate > 0
                ? String(Math.floor((estimate % 3600) / 60))
                : '',
        )

        setError('')
    }

    function cancelEditingTask(): void {
        setEditingTaskId(null)
        setEditTitle('')
        setEditDescription('')
        setEditPriority('medium')
        setEditDueDate('')
        setEditProjectId('')
        setEditEstimatedHours('')
        setEditEstimatedMinutes('')
    }

    async function handleEditTask(
        event: FormEvent<HTMLFormElement>,
        taskId: string,
    ): Promise<void> {
        event.preventDefault()

        if (processingTaskId !== null) return

        const normalizedTitle = editTitle.trim()

        if (!normalizedTitle) {
            setError('Название задачи не может быть пустым.')
            return
        }

        const hours = editEstimatedHours.trim() === '' ? 0 : Number(editEstimatedHours)
        const minutes = editEstimatedMinutes.trim() === '' ? 0 : Number(editEstimatedMinutes)

        if (
            !Number.isSafeInteger(hours) ||
            hours < 0 ||
            !Number.isSafeInteger(minutes) ||
            minutes < 0 ||
            minutes > 59
        ) {
            setError('Проверь плановое время задачи.')
            return
        }

        const estimatedDurationSeconds = hours * 3600 + minutes * 60

        if (!Number.isSafeInteger(estimatedDurationSeconds)) {
            setError('Указано слишком большое плановое время.')
            return
        }

        setProcessingTaskId(taskId)
        setError('')

        try {
            const updatedTask = await window.sephira.updateTask({
                id: taskId,
                title: normalizedTitle,
                description: editDescription.trim(),
                priority: editPriority,
                dueDate: editDueDate || null,
                estimatedDurationSeconds:
                    estimatedDurationSeconds > 0
                        ? estimatedDurationSeconds
                        : null,
            })

            setTasks((currentTasks) =>
                currentTasks.map((task) =>
                    task.id === updatedTask.id ? updatedTask : task,
                ),
            )

            await updateTaskProjectRelation(taskId, editProjectId || null)

            cancelEditingTask()
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось сохранить изменения задачи',
            )
        } finally {
            setProcessingTaskId(null)
        }
    }

    async function handleUpdateTaskStatus(
        taskId: string,
        status: TaskStatus,
    ): Promise<void> {
        if (processingTaskId !== null) {
            return
        }

        if (status === 'completed') {
            const task = tasks.find((item) => item.id === taskId)

            if (task) {
                const incompleteTasks =
                    getIncompleteTaskDescendantsForConfirmation(
                        taskId,
                        tasks,
                        taskSubtaskRelations,
                    )

                if (incompleteTasks.length > 0) {
                    setError('')

                    setTaskCompletionPrompt({
                        task,
                        incompleteTasks,
                    })

                    return
                }
            }
        }

        setProcessingTaskId(taskId)
        setError('')

        try {
            const updatedTask = await window.sephira.updateTaskStatus({
                id: taskId,
                status,
            })

            setTasks((currentTasks) =>
                currentTasks.map((task) =>
                    task.id === updatedTask.id ? updatedTask : task,
                ),
            )
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось изменить статус задачи',
            )
        } finally {
            setProcessingTaskId(null)
        }
    }

    async function handleConfirmTaskTreeCompletion(): Promise<void> {
        const prompt = taskCompletionPrompt

        if (!prompt || processingTaskId !== null) {
            return
        }

        setProcessingTaskId(prompt.task.id)
        setError('')

        try {
            const updatedTasks = await window.sephira.completeTaskTree({
                id: prompt.task.id,
            })

            const updatedTasksById = new Map(
                updatedTasks.map((task) => [task.id, task]),
            )

            setTasks((currentTasks) =>
                currentTasks.map(
                    (task) => updatedTasksById.get(task.id) ?? task,
                ),
            )

            setTaskCompletionPrompt(null)
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось завершить задачу и её подзадачи.',
            )
        } finally {
            setProcessingTaskId(null)
        }
    }

    async function handleDeleteTask(taskId: string): Promise<void> {
        if (processingTaskId !== null) {
            return
        }

        setProcessingTaskId(taskId)
        setError('')

        try {
            await window.sephira.deleteTask({
                id: taskId,
            })

            setTasks((currentTasks) =>
                currentTasks.filter((task) => task.id !== taskId),
            )

            setTaskProjectRelations((currentRelations) =>
                currentRelations.filter(
                    (relation) =>
                        relation.sourceId !== taskId &&
                        relation.targetId !== taskId,
                ),
            )

            setTaskSubtaskRelations((currentRelations) =>
                currentRelations.filter(
                    (relation) =>
                        relation.sourceId !== taskId &&
                        relation.targetId !== taskId,
                ),
            )

            if (editingTaskId === taskId) {
                cancelEditingTask()
            }

            if (selectedTaskId === taskId) {
                setSelectedTaskId(null)
                setTaskDetailsStack([])
                setCurrentPage('tasks')
            }
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось удалить задачу',
            )
        } finally {
            setProcessingTaskId(null)
        }
    }

    async function handleCreateSubtask(
        parentTaskId: string,
        title: string,
    ): Promise<void> {
        const normalizedTitle = title.trim()

        if (!normalizedTitle) {
            throw new Error('Название подзадачи не может быть пустым.')
        }

        const childTask = await window.sephira.createTask({
            title: normalizedTitle,
        })

        let relation: RelationDTO

        try {
            relation = await window.sephira.createRelation({
                sourceId: parentTaskId,
                targetId: childTask.id,
                type: 'task_subtask',
            })
        } catch (relationError) {
            try {
                await window.sephira.deleteTask({
                    id: childTask.id,
                })
            } catch (cleanupError) {
                setTasks((currentTasks) => [
                    ...currentTasks,
                    childTask,
                ])

                const cleanupMessage = cleanupError instanceof Error
                    ? cleanupError.message
                    : 'неизвестная ошибка'

                throw new Error(
                    `Не удалось создать связь с родительской задачей. ` +
                    `Подзадача осталась самостоятельной. Ошибка очистки: ${cleanupMessage}`,
                    { cause: cleanupError },
                )
            }

            throw relationError
        }

        setTasks((currentTasks) => [
            ...currentTasks,
            childTask,
        ])

        setTaskSubtaskRelations((currentRelations) => [
            ...currentRelations,
            relation,
        ])
    }

    async function handleToggleSubtask(subtask: TaskDTO): Promise<void> {
        const updatedTask = await window.sephira.updateTaskStatus({
            id: subtask.id,
            status: subtask.status === 'completed'
                ? 'todo'
                : 'completed',
        })

        setTasks((currentTasks) =>
            currentTasks.map((task) =>
                task.id === updatedTask.id
                    ? updatedTask
                    : task,
            ),
        )
    }

    async function handleRemoveSubtask(
        parentTaskId: string,
        subtaskId: string,
    ): Promise<void> {
        const relation = taskSubtaskRelations.find(
            (item) =>
                item.sourceId === parentTaskId &&
                item.targetId === subtaskId &&
                item.type === 'task_subtask',
        )

        if (!relation) {
            throw new Error('Связь с подзадачей не найдена.')
        }

        await window.sephira.deleteRelation({
            id: relation.id,
        })

        setTaskSubtaskRelations((currentRelations) =>
            currentRelations.filter(
                (item) => item.id !== relation.id,
            ),
        )
    }

    function openFocusForTask(
        taskId: string,
        returnPage: AppPage = currentPage,
    ): void {
        setFocusTaskId(taskId)
        setFocusReturnPage(returnPage)
        setCurrentPage('focus')
    }

    function openTaskDetails(
        taskId: string,
        returnPage: AppPage = currentPage,
    ): void {
        if (returnPage === 'task-details' && selectedTaskId !== null) {
            setTaskDetailsStack((currentStack) => [
                ...currentStack,
                selectedTaskId,
            ])
        } else {
            setTaskDetailsStack([])
            setTaskDetailsReturnPage(returnPage)
        }

        setSelectedTaskId(taskId)
        setCurrentPage('task-details')
    }

    async function handleFocusBack(): Promise<void> {
        try {
            const loadedSessions = await window.sephira.listFocusSessions()
            setFocusSessions(loadedSessions)
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось обновить учёт времени',
            )
        }

        setCurrentPage(focusReturnPage)
        setFocusTaskId(null)
    }

    const selectedTask = tasks.find(
        (task) => task.id === selectedTaskId,
    )

    const selectedSubtasks = selectedTask
        ? taskSubtaskRelations
            .filter(
                (relation) => relation.sourceId === selectedTask.id,
            )
            .map((relation) =>
                tasks.find((task) => task.id === relation.targetId),
            )
            .filter(
                (subtask): subtask is TaskDTO =>
                    subtask !== undefined,
            )
        : []

    const completedCount = tasks.filter(
        (task) => task.status === 'completed',
    ).length

    const activeCount = tasks.length - completedCount

    // Search, filtering and sorting.

    const today = getLocalDate()

    const priorityOrder: Record<TaskPriority, number> = {
        low: 1,
        medium: 2,
        high: 3,
        urgent: 4,
    }

    const normalizedSearch = searchQuery.trim().toLocaleLowerCase('ru')

    const visibleTasks = tasks
        .filter((task) => {
            if (statusFilter !== 'all' && task.status !== statusFilter) {
                return false
            }

            if (priorityFilter !== 'all' && task.priority !== priorityFilter) {
                return false
            }

            if (normalizedSearch) {
                const searchableText = `${task.title} ${task.description ?? ''}`
                    .toLocaleLowerCase('ru')

                if (!searchableText.includes(normalizedSearch)) {
                    return false
                }
            }

            if (deadlineFilter === 'overdue') {
                return (
                    task.dueDate !== null &&
                    task.dueDate < today &&
                    task.status !== 'completed'
                )
            }

            if (deadlineFilter === 'today') {
                return task.dueDate === today
            }

            if (deadlineFilter === 'upcoming') {
                return task.dueDate !== null && task.dueDate > today
            }

            if (deadlineFilter === 'none') {
                return task.dueDate === null
            }

            return true
        })
        .sort((a, b) => {
            switch (sortBy) {
                case 'created_asc':
                    return (
                        new Date(a.createdAt).getTime() -
                        new Date(b.createdAt).getTime()
                    )

                case 'due_asc': {
                    if (a.dueDate === null && b.dueDate === null) {
                        return 0
                    }

                    if (a.dueDate === null) {
                        return 1
                    }

                    if (b.dueDate === null) {
                        return -1
                    }

                    return a.dueDate.localeCompare(b.dueDate)
                }

                case 'priority_desc':
                    return priorityOrder[b.priority] - priorityOrder[a.priority]

                case 'title_asc':
                    return a.title.localeCompare(b.title, 'ru')

                case 'created_desc':
                default:
                    return (
                        new Date(b.createdAt).getTime() -
                        new Date(a.createdAt).getTime()
                    )
            }
        })

    function resetTaskFilters(): void {
        setSearchQuery('')
        setStatusFilter('all')
        setPriorityFilter('all')
        setDeadlineFilter('all')
        setSortBy('created_desc')
    }

    return (
        <div className="app-shell">
            <aside className="sidebar">
                <div className="brand">
                    <div className="brand-mark">S</div>

                    <div className="brand-name">
                        <span>SEPHIRA</span>
                        <small>PERSONAL SYSTEM</small>
                    </div>
                </div>

                <div className="sidebar-section">
                    <span className="sidebar-label">WORKSPACE</span>

                    <button
                        className={`nav-item ${currentPage === 'today' ? 'active' : ''}`}
                        type="button"
                        onClick={() => {
                            setSelectedTaskId(null)
                            setTaskDetailsStack([])
                            setCurrentPage('today')
                        }}
                    >
                        <span className="nav-icon">⌂</span>
                        <span>Сегодня</span>
                    </button>

                    <button
                        className={`nav-item ${currentPage === 'tasks' ? 'active' : ''}`}
                        type="button"
                        onClick={() => {
                            setSelectedTaskId(null)
                            setTaskDetailsStack([])
                            setCurrentPage('tasks')
                        }}
                    >
                        <span className="nav-icon">◈</span>
                        <span>Мои задачи</span>
                        <span className="nav-count">{tasks.length}</span>
                    </button>

                    <button
                        className={`nav-item ${currentPage === 'projects' ? 'active' : ''}`}
                        type="button"
                        onClick={() => {
                            setTaskDetailsStack([])
                            setCurrentPage('projects')
                        }}
                    >
                        <span className="nav-icon">▦</span>
                        <span>Проекты</span>
                    </button>

                    <button className="nav-item" type="button" disabled>
                        <span className="nav-icon">◎</span>
                        <span>Цели</span>
                    </button>

                    <button className="nav-item" type="button" disabled>
                        <span className="nav-icon">▤</span>
                        <span>Заметки</span>
                    </button>
                </div>

                <div className="sidebar-section">
                    <span className="sidebar-label">PERSONAL</span>

                    <button
                        className={`nav-item ${currentPage === 'focus' ? 'active' : ''}`}
                        type="button"
                        onClick={() => {
                            setFocusTaskId(null)
                            setTaskDetailsStack([])
                            setCurrentPage('focus')
                        }}
                    >
                        <span className="nav-icon">◷</span>
                        <span>Фокус</span>
                    </button>

                    <button className="nav-item" type="button" disabled>
                        <span className="nav-icon">⌁</span>
                        <span>Привычки</span>
                    </button>
                </div>

                <div className="sidebar-bottom">
                    <div className="profile-avatar">S</div>

                    <div className="profile-info">
                        <span>My Workspace</span>
                        <small>Локальный профиль</small>
                    </div>

                    <span className="connection-indicator" />
                </div>
            </aside>

            <main className="main-content">
                <header className="topbar">
                    <div className="breadcrumb">
                        Workspace <span>/</span>
                        {currentPage === 'today'
                            ? 'Сегодня'
                            : currentPage === 'focus'
                                ? 'Фокус'
                                : currentPage === 'projects'
                                    ? 'Проекты'
                                    : currentPage === 'task-details' && selectedTask
                                        ? selectedTask.title
                                        : 'Мои задачи'}
                    </div>

                    <div className="topbar-right">
                        <span className="local-status">
                            <span />
                            LOCAL
                        </span>

                        <span className="version">
                            v{appVersion || '0.1.0'}
                        </span>
                    </div>
                </header>

                {currentPage === 'focus' ? (
                    <div className="page-content focus-page-content">
                        <FocusPage
                            tasks={tasks}
                            initialTaskId={focusTaskId}
                            onBack={() => {
                                void handleFocusBack()
                            }}
                        />
                    </div>
                ) : currentPage === 'task-details' && selectedTask ? (
                    <div className="page-content">
                        <TaskDetailsPage
                            key={selectedTask.id}
                            task={selectedTask}
                            sessions={focusSessions}
                            subtasks={selectedSubtasks}
                            onBack={() => {
                                const parentTaskId = taskDetailsStack.at(-1)

                                if (parentTaskId !== undefined) {
                                    setTaskDetailsStack((currentStack) =>
                                        currentStack.slice(0, -1),
                                    )

                                    setSelectedTaskId(parentTaskId)
                                    setCurrentPage('task-details')
                                    return
                                }

                                setSelectedTaskId(null)
                                setCurrentPage(taskDetailsReturnPage)
                            }}
                            onFocus={() => {
                                openFocusForTask(selectedTask.id, 'task-details')
                            }}
                            onEdit={() => {
                                startEditingTask(selectedTask)
                                setCurrentPage('tasks')
                            }}
                            onCreateSubtask={(subtaskTitle) =>
                                handleCreateSubtask(
                                    selectedTask.id,
                                    subtaskTitle,
                                )
                            }
                            onToggleSubtask={handleToggleSubtask}
                            onOpenSubtask={(taskId) => {
                                openTaskDetails(taskId, 'task-details')
                            }}
                            onRemoveSubtask={(subtaskId) =>
                                handleRemoveSubtask(
                                    selectedTask.id,
                                    subtaskId,
                                )
                            }
                        />
                    </div>
                ) : currentPage === 'projects' ? (
                    <div className="page-content">
                        <ProjectsPage
                            onOpenTaskDetails={(taskId) => {
                                openTaskDetails(taskId, 'projects')
                            }}
                            onStartFocus={(taskId) => {
                                openFocusForTask(taskId, 'projects')
                            }}
                        />
                    </div>
                ) : currentPage === 'today' ? (
                    <div className="page-content">
                        <TodayPage
                            tasks={tasks}
                            sessions={focusSessions}
                            onOpenTaskDetails={(taskId) => {
                                openTaskDetails(taskId, 'today')
                            }}
                            onStartFocus={(taskId) => {
                                openFocusForTask(taskId, 'today')
                            }}
                            onOpenTasks={() => {
                                setSelectedTaskId(null)
                                setTaskDetailsStack([])
                                setCurrentPage('tasks')
                            }}
                        />
                    </div>
                ) : (
                    <div className="page-content">
                        <section className="page-heading">
                            <div>
                                <div className="eyebrow">
                                    PERSONAL WORKSPACE
                                </div>

                                <h1>Мои задачи</h1>

                                <p>
                                    Пространство для управления твоими действиями.
                                </p>
                            </div>

                            <div className="date-label">
                                {new Intl.DateTimeFormat('ru-RU', {
                                    day: 'numeric',
                                    month: 'long',
                                    year: 'numeric',
                                }).format(new Date())}
                            </div>
                        </section>

                        <section className="stats-grid">
                            <div className="stat-card">
                                <span className="stat-label">ВСЕГО ЗАДАЧ</span>
                                <strong>{tasks.length}</strong>
                                <span className="stat-caption">
                                    Создано в системе
                                </span>
                            </div>

                            <div className="stat-card">
                                <span className="stat-label">АКТИВНЫЕ</span>
                                <strong>{activeCount}</strong>
                                <span className="stat-caption">
                                    Ожидают выполнения
                                </span>
                            </div>

                            <div className="stat-card">
                                <span className="stat-label">ЗАВЕРШЕНО</span>
                                <strong>{completedCount}</strong>
                                <span className="stat-caption">
                                    Выполненные задачи
                                </span>
                            </div>
                        </section>

                        <section className="tasks-section">
                            <div className="section-heading">
                                <div>
                                    <h2>Список задач</h2>
                                    <p>
                                        Твои текущие действия и обязательства
                                    </p>
                                </div>

                                <span className="section-counter">
                                    {visibleTasks.length} / {tasks.length} ITEMS
                                </span>
                            </div>

                            <form
                                className="create-task-form"
                                onSubmit={(event) => {
                                    void handleCreateTask(event)
                                }}
                            >
                                <div className="form-fields">
                                    <input
                                        className="task-title-input"
                                        value={title}
                                        onChange={(event) => {
                                            setTitle(event.target.value)
                                        }}
                                        placeholder="Название новой задачи..."
                                        maxLength={200}
                                        disabled={isSubmitting}
                                    />

                                    <input
                                        className="task-description-input"
                                        value={description}
                                        onChange={(event) => {
                                            setDescription(event.target.value)
                                        }}
                                        placeholder="Описание (необязательно)"
                                        maxLength={2000}
                                        disabled={isSubmitting}
                                    />

                                    <div className="task-meta-fields">
                                        <label>
                                            <span>Приоритет</span>
                                            <select
                                                value={priority}
                                                onChange={(event) => {
                                                    setPriority(event.target.value as TaskPriority)
                                                }}
                                                disabled={isSubmitting}
                                            >
                                                <option value="low">Низкий</option>
                                                <option value="medium">Средний</option>
                                                <option value="high">Высокий</option>
                                                <option value="urgent">Срочный</option>
                                            </select>
                                        </label>

                                        <label>
                                            <span>Срок выполнения</span>
                                            <input
                                                type="date"
                                                value={dueDate}
                                                onChange={(event) => {
                                                    setDueDate(event.target.value)
                                                }}
                                                disabled={isSubmitting}
                                            />
                                        </label>

                                        <label>
                                            <span>Проект</span>
                                            <select
                                                value={selectedProjectId}
                                                onChange={(event) => {
                                                    setSelectedProjectId(event.target.value)
                                                }}
                                                disabled={isSubmitting}
                                            >
                                                <option value="">Без проекта</option>
                                                {projects
                                                    .filter((project) => project.status !== 'archived')
                                                    .map((project) => (
                                                        <option
                                                            key={project.id}
                                                            value={project.id}
                                                        >
                                                            {project.title}
                                                        </option>
                                                    ))}
                                            </select>
                                        </label>
                                    </div>

                                    <div className="task-estimate-fields">
                                        <span>Плановое время</span>

                                        <label>
                                            <input
                                                type="number"
                                                min="0"
                                                step="1"
                                                value={estimatedHours}
                                                onChange={(event) => {
                                                    setEstimatedHours(event.target.value)
                                                }}
                                                placeholder="0"
                                                disabled={isSubmitting}
                                            />
                                            <span>ч</span>
                                        </label>

                                        <label>
                                            <input
                                                type="number"
                                                min="0"
                                                max="59"
                                                step="1"
                                                value={estimatedMinutes}
                                                onChange={(event) => {
                                                    setEstimatedMinutes(event.target.value)
                                                }}
                                                placeholder="0"
                                                disabled={isSubmitting}
                                            />
                                            <span>мин</span>
                                        </label>
                                    </div>
                                </div>

                                <button
                                    className="create-task-button"
                                    type="submit"
                                    disabled={!title.trim() || isSubmitting}
                                >
                                    {isSubmitting ? 'Создание...' : '+ Создать'}
                                </button>
                            </form>

                            {error && !taskCompletionPrompt && (
                                <div className="error-message">
                                    {error}
                                </div>
                            )}

                            {!isLoading && tasks.length > 0 && (
                                <div className="task-filters">
                                    <input
                                        className="task-search"
                                        type="search"
                                        value={searchQuery}
                                        onChange={(event) => {
                                            setSearchQuery(event.target.value)
                                        }}
                                        placeholder="Поиск по названию и описанию..."
                                    />

                                    <div className="task-filter-fields">
                                        <label>
                                            <span>Статус</span>
                                            <select
                                                value={statusFilter}
                                                onChange={(event) => {
                                                    setStatusFilter(
                                                        event.target.value as TaskStatus | 'all',
                                                    )
                                                }}
                                            >
                                                <option value="all">Все статусы</option>
                                                <option value="todo">К выполнению</option>
                                                <option value="in_progress">В процессе</option>
                                                <option value="completed">Завершённые</option>
                                            </select>
                                        </label>

                                        <label>
                                            <span>Приоритет</span>
                                            <select
                                                value={priorityFilter}
                                                onChange={(event) => {
                                                    setPriorityFilter(
                                                        event.target.value as TaskPriority | 'all',
                                                    )
                                                }}
                                            >
                                                <option value="all">Любой приоритет</option>
                                                <option value="low">Низкий</option>
                                                <option value="medium">Средний</option>
                                                <option value="high">Высокий</option>
                                                <option value="urgent">Срочный</option>
                                            </select>
                                        </label>

                                        <label>
                                            <span>Срок</span>
                                            <select
                                                value={deadlineFilter}
                                                onChange={(event) => {
                                                    setDeadlineFilter(
                                                        event.target.value as DeadlineFilter,
                                                    )
                                                }}
                                            >
                                                <option value="all">Любой срок</option>
                                                <option value="overdue">Просроченные</option>
                                                <option value="today">На сегодня</option>
                                                <option value="upcoming">Предстоящие</option>
                                                <option value="none">Без срока</option>
                                            </select>
                                        </label>

                                        <label>
                                            <span>Сортировка</span>
                                            <select
                                                value={sortBy}
                                                onChange={(event) => {
                                                    setSortBy(event.target.value as TaskSort)
                                                }}
                                            >
                                                <option value="created_desc">Сначала новые</option>
                                                <option value="created_asc">Сначала старые</option>
                                                <option value="due_asc">По ближайшему сроку</option>
                                                <option value="priority_desc">По приоритету</option>
                                                <option value="title_asc">По названию</option>
                                            </select>
                                        </label>
                                    </div>

                                    <div className="task-filter-footer">
                                        <span>
                                            Показано: {visibleTasks.length} из {tasks.length}
                                        </span>

                                        <button
                                            className="task-delete-button"
                                            type="button"
                                            onClick={resetTaskFilters}
                                            disabled={
                                                searchQuery === '' &&
                                                statusFilter === 'all' &&
                                                priorityFilter === 'all' &&
                                                deadlineFilter === 'all' &&
                                                sortBy === 'created_desc'
                                            }
                                        >
                                            Сбросить фильтры
                                        </button>
                                    </div>
                                </div>
                            )}

                            {isLoading ? (
                                <div className="empty-state">
                                    <div className="loading-indicator" />
                                    <span>Загрузка задач...</span>
                                </div>
                            ) : tasks.length === 0 ? (
                                <div className="empty-state">
                                    <div className="empty-icon">◈</div>

                                    <strong>Пока здесь пусто</strong>

                                    <span>
                                        Создай первую задачу, чтобы начать работу.
                                    </span>
                                </div>
                            ) : visibleTasks.length === 0 ? (
                                <div className="empty-state">
                                    <div className="empty-icon">⌕</div>
                                    <strong>Ничего не найдено</strong>
                                    <span>
                                        Измени параметры поиска или сбрось фильтры.
                                    </span>
                                </div>
                            ) : (
                                <div className="task-list">
                                    {visibleTasks.map((task) => {
                                        const isProcessing = processingTaskId === task.id
                                        const isAnyTaskProcessing = processingTaskId !== null
                                        const isEditing = editingTaskId === task.id

                                        const actualSeconds = focusSessions
                                            .filter((session) => session.taskId === task.id)
                                            .reduce(
                                                (total, session) => total + session.durationSeconds,
                                                0,
                                            )

                                        const plannedSeconds = task.estimatedDurationSeconds

                                        const remainingSeconds = plannedSeconds === null
                                            ? null
                                            : Math.max(plannedSeconds - actualSeconds, 0)

                                        const progressPercent =
                                            plannedSeconds === null || plannedSeconds <= 0
                                                ? null
                                                : Math.min(
                                                    100,
                                                    Math.round(
                                                        (actualSeconds / plannedSeconds) * 100,
                                                    ),
                                                )

                                        const nextStatus: TaskStatus =
                                            task.status === 'todo'
                                                ? 'in_progress'
                                                : task.status === 'in_progress'
                                                    ? 'completed'
                                                    : 'todo'

                                        const actionLabel =
                                            task.status === 'todo'
                                                ? 'Начать'
                                                : task.status === 'in_progress'
                                                    ? 'Завершить'
                                                    : 'Вернуть'

                                        return (
                                            <article
                                                className={`task-card ${isEditing ? 'task-card-editing' : ''}`}
                                                key={task.id}
                                            >
                                                <div className="task-status-mark">
                                                    {task.status === 'completed'
                                                        ? '✓'
                                                        : task.status === 'in_progress'
                                                            ? '◷'
                                                            : '○'}
                                                </div>

                                                <div className="task-content">
                                                    {isEditing ? (
                                                        <form
                                                            className="edit-task-form"
                                                            onSubmit={(event) => {
                                                                void handleEditTask(event, task.id)
                                                            }}
                                                        >
                                                            <input
                                                                className="edit-task-title"
                                                                value={editTitle}
                                                                onChange={(event) => {
                                                                    setEditTitle(event.target.value)
                                                                }}
                                                                placeholder="Название задачи"
                                                                maxLength={200}
                                                                autoFocus
                                                            />

                                                            <textarea
                                                                className="edit-task-description"
                                                                value={editDescription}
                                                                onChange={(event) => {
                                                                    setEditDescription(event.target.value)
                                                                }}
                                                                placeholder="Описание задачи"
                                                                maxLength={2000}
                                                                rows={3}
                                                            />

                                                            <div className="task-meta-fields edit-task-meta">
                                                                <label>
                                                                    <span>Приоритет</span>
                                                                    <select
                                                                        value={editPriority}
                                                                        onChange={(event) => {
                                                                            setEditPriority(event.target.value as TaskPriority)
                                                                        }}
                                                                        disabled={isProcessing}
                                                                    >
                                                                        <option value="low">Низкий</option>
                                                                        <option value="medium">Средний</option>
                                                                        <option value="high">Высокий</option>
                                                                        <option value="urgent">Срочный</option>
                                                                    </select>
                                                                </label>

                                                                <label>
                                                                    <span>Срок выполнения</span>
                                                                    <input
                                                                        type="date"
                                                                        value={editDueDate}
                                                                        onChange={(event) => {
                                                                            setEditDueDate(event.target.value)
                                                                        }}
                                                                        disabled={isProcessing}
                                                                    />
                                                                </label>

                                                                <label>
                                                                    <span>Проект</span>
                                                                    <select
                                                                        value={editProjectId}
                                                                        onChange={(event) => {
                                                                            setEditProjectId(event.target.value)
                                                                        }}
                                                                        disabled={isProcessing}
                                                                    >
                                                                        <option value="">Без проекта</option>
                                                                        {projects
                                                                            .filter((project) => project.status !== 'archived')
                                                                            .map((project) => (
                                                                                <option
                                                                                    key={project.id}
                                                                                    value={project.id}
                                                                                >
                                                                                    {project.title}
                                                                                </option>
                                                                            ))}
                                                                    </select>
                                                                </label>

                                                                {editDueDate && (
                                                                    <button
                                                                        className="task-delete-button"
                                                                        type="button"
                                                                        disabled={isProcessing}
                                                                        onClick={() => setEditDueDate('')}
                                                                    >
                                                                        Убрать срок
                                                                    </button>
                                                                )}
                                                            </div>

                                                            <div className="task-estimate-fields edit-task-estimate">
                                                                <span>Плановое время</span>

                                                                <label>
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        step="1"
                                                                        value={editEstimatedHours}
                                                                        onChange={(event) => {
                                                                            setEditEstimatedHours(event.target.value)
                                                                        }}
                                                                        placeholder="0"
                                                                    />
                                                                    <span>ч</span>
                                                                </label>

                                                                <label>
                                                                    <input
                                                                        type="number"
                                                                        min="0"
                                                                        max="59"
                                                                        step="1"
                                                                        value={editEstimatedMinutes}
                                                                        onChange={(event) => {
                                                                            setEditEstimatedMinutes(event.target.value)
                                                                        }}
                                                                        placeholder="0"
                                                                    />
                                                                    <span>мин</span>
                                                                </label>

                                                                <span className="edit-task-hint">
                                                                    Оставь оба поля пустыми, чтобы убрать план.
                                                                </span>
                                                            </div>

                                                            <div className="edit-task-actions">
                                                                <button
                                                                    className="task-action-button"
                                                                    type="submit"
                                                                    disabled={
                                                                        isProcessing ||
                                                                        !editTitle.trim()
                                                                    }
                                                                >
                                                                    {isProcessing ? 'Сохранение...' : 'Сохранить'}
                                                                </button>

                                                                <button
                                                                    className="task-delete-button edit-cancel-button"
                                                                    type="button"
                                                                    disabled={isProcessing}
                                                                    onClick={cancelEditingTask}
                                                                >
                                                                    Отмена
                                                                </button>
                                                            </div>
                                                        </form>
                                                    ) : (
                                                        <>
                                                            <button
                                                                className="task-title-link"
                                                                type="button"
                                                                onClick={() => openTaskDetails(task.id)}
                                                            >
                                                                {task.title}
                                                            </button>

                                                            {task.description && (
                                                                <p>{task.description}</p>
                                                            )}

                                                            <div className="task-meta-display">
                                                                <span className={`priority-label priority-${task.priority}`}>
                                                                    {getPriorityLabel(task.priority)}
                                                                </span>

                                                                {task.dueDate && (
                                                                    <span
                                                                        className={`task-due-date ${task.dueDate < getLocalDate() &&
                                                                            task.status !== 'completed'
                                                                            ? 'task-overdue'
                                                                            : ''
                                                                            }`}
                                                                    >
                                                                        ◷ {formatDueDate(task.dueDate)}
                                                                        {task.dueDate < getLocalDate() &&
                                                                            task.status !== 'completed'
                                                                            ? ' · Просрочена'
                                                                            : ''}
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="task-time-info">
                                                                {plannedSeconds !== null && (
                                                                    <div className="task-time-row">
                                                                        <span>План</span>
                                                                        <strong>
                                                                            {formatDuration(plannedSeconds)}
                                                                        </strong>
                                                                    </div>
                                                                )}

                                                                {(actualSeconds > 0 || task.status === 'completed') && (
                                                                    <div className="task-time-row">
                                                                        <span>Фактически затрачено</span>
                                                                        <strong>
                                                                            {formatDuration(actualSeconds)}
                                                                        </strong>
                                                                    </div>
                                                                )}

                                                                {remainingSeconds !== null && (
                                                                    <div className="task-time-row">
                                                                        <span>Осталось</span>
                                                                        <strong>
                                                                            {formatDuration(remainingSeconds)}
                                                                        </strong>
                                                                    </div>
                                                                )}

                                                                {progressPercent !== null && (
                                                                    <div className="task-progress">
                                                                        <div className="task-progress-track">
                                                                            <div
                                                                                className="task-progress-value"
                                                                                style={{
                                                                                    width: `${progressPercent}%`,
                                                                                }}
                                                                            />
                                                                        </div>

                                                                        <span>{progressPercent}%</span>
                                                                    </div>
                                                                )}
                                                            </div>

                                                            <span className="task-created">
                                                                Создана: {new Intl.DateTimeFormat(
                                                                    'ru-RU',
                                                                    {
                                                                        day: 'numeric',
                                                                        month: 'short',
                                                                        year: 'numeric',
                                                                    },
                                                                ).format(new Date(task.createdAt))}
                                                            </span>
                                                        </>
                                                    )}
                                                </div>

                                                {!isEditing && (
                                                    <>
                                                        <span
                                                            className={`task-status status-${task.status}`}
                                                        >
                                                            {task.status === 'completed'
                                                                ? 'Завершена'
                                                                : task.status === 'in_progress'
                                                                    ? 'В процессе'
                                                                    : 'К выполнению'}
                                                        </span>

                                                        <div className="task-actions">
                                                            <button
                                                                className="task-action-button task-focus-button"
                                                                type="button"
                                                                disabled={isAnyTaskProcessing}
                                                                onClick={() => openFocusForTask(task.id)}
                                                            >
                                                                ◷ Фокус
                                                            </button>

                                                            <button
                                                                className="task-action-button"
                                                                type="button"
                                                                disabled={
                                                                    isAnyTaskProcessing ||
                                                                    editingTaskId !== null
                                                                }
                                                                onClick={() => startEditingTask(task)}
                                                            >
                                                                Изменить
                                                            </button>

                                                            <button
                                                                className="task-action-button"
                                                                type="button"
                                                                disabled={
                                                                    isAnyTaskProcessing ||
                                                                    editingTaskId !== null
                                                                }
                                                                onClick={() => {
                                                                    void handleUpdateTaskStatus(
                                                                        task.id,
                                                                        nextStatus,
                                                                    )
                                                                }}
                                                            >
                                                                {isProcessing ? '...' : actionLabel}
                                                            </button>

                                                            <button
                                                                className="task-delete-button"
                                                                type="button"
                                                                disabled={
                                                                    isAnyTaskProcessing ||
                                                                    editingTaskId !== null
                                                                }
                                                                onClick={() => {
                                                                    void handleDeleteTask(task.id)
                                                                }}
                                                            >
                                                                {isProcessing ? '...' : 'Удалить'}
                                                            </button>
                                                        </div>
                                                    </>
                                                )}
                                            </article>
                                        )
                                    })}
                                </div>
                            )}
                        </section>
                    </div>
                )}
            </main>

            {taskCompletionPrompt && (
                <TaskCompletionDialog
                    taskTitle={taskCompletionPrompt.task.title}
                    incompleteTasks={taskCompletionPrompt.incompleteTasks}
                    isProcessing={processingTaskId === taskCompletionPrompt.task.id}
                    error={error}
                    onCancel={() => {
                        if (processingTaskId === null) {
                            setTaskCompletionPrompt(null)
                            setError('')
                        }
                    }}
                    onConfirm={() => {
                        void handleConfirmTaskTreeCompletion()
                    }}
                />
            )}
        </div>
    )
}

export default App