import { useEffect, useState } from 'react'

import type { FormEvent } from 'react'

import type {
    ProjectDTO,
    ProjectStatus,
    RelationDTO,
    TaskDTO,
} from '../../electron'

import './ProjectsPage.css'

interface ProjectsPageProps {
    onOpenTaskDetails: (taskId: string) => void
    onStartFocus: (taskId: string) => void
}

function getProjectStatusLabel(status: ProjectStatus): string {
    const labels: Record<ProjectStatus, string> = {
        active: 'Активный',
        on_hold: 'Приостановлен',
        completed: 'Завершён',
        archived: 'В архиве',
    }

    return labels[status]
}

function getTaskStatusLabel(status: TaskDTO['status']): string {
    const labels: Record<TaskDTO['status'], string> = {
        todo: 'К выполнению',
        in_progress: 'В процессе',
        completed: 'Завершена',
    }

    return labels[status]
}

function formatProjectDate(value: string): string {
    return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
    }).format(new Date(value))
}

function ProjectsPage({
    onOpenTaskDetails,
    onStartFocus,
}: ProjectsPageProps) {
    const [projects, setProjects] = useState<ProjectDTO[]>([])
    const [tasks, setTasks] = useState<TaskDTO[]>([])
    const [relations, setRelations] = useState<RelationDTO[]>([])

    const [title, setTitle] = useState('')
    const [description, setDescription] = useState('')

    const [editingProjectId, setEditingProjectId] = useState<string | null>(null)
    const [editTitle, setEditTitle] = useState('')
    const [editDescription, setEditDescription] = useState('')
    const [editStatus, setEditStatus] = useState<ProjectStatus>('active')

    const [isLoading, setIsLoading] = useState(true)
    const [isSubmitting, setIsSubmitting] = useState(false)
    const [processingProjectId, setProcessingProjectId] = useState<string | null>(null)
    const [error, setError] = useState('')

    useEffect(() => {
        let isActive = true

        async function loadData(): Promise<void> {
            try {
                const [
                    loadedProjects,
                    loadedTasks,
                    loadedRelations,
                ] = await Promise.all([
                    window.sephira.listProjects(),
                    window.sephira.listTasks(),
                    window.sephira.listRelations({
                        type: 'task_project',
                    }),
                ])

                if (!isActive) {
                    return
                }

                setProjects(loadedProjects)
                setTasks(loadedTasks)
                setRelations(loadedRelations)
            } catch (caughtError) {
                if (isActive) {
                    setError(
                        caughtError instanceof Error
                            ? caughtError.message
                            : 'Не удалось загрузить данные проектов',
                    )
                }
            } finally {
                if (isActive) {
                    setIsLoading(false)
                }
            }
        }

        void loadData()

        return () => {
            isActive = false
        }
    }, [])

    async function handleCreateProject(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault()

        const normalizedTitle = title.trim()

        if (!normalizedTitle || isSubmitting) {
            return
        }

        setIsSubmitting(true)
        setError('')

        try {
            const project = await window.sephira.createProject({
                title: normalizedTitle,
                description: description.trim() || undefined,
            })

            setProjects((currentProjects) => [
                project,
                ...currentProjects,
            ])

            setTitle('')
            setDescription('')
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось создать проект',
            )
        } finally {
            setIsSubmitting(false)
        }
    }

    function startEditing(project: ProjectDTO): void {
        setEditingProjectId(project.id)
        setEditTitle(project.title)
        setEditDescription(project.description)
        setEditStatus(project.status)
        setError('')
    }

    function cancelEditing(): void {
        setEditingProjectId(null)
        setEditTitle('')
        setEditDescription('')
        setEditStatus('active')
    }

    async function handleUpdateProject(
        event: FormEvent<HTMLFormElement>,
        projectId: string,
    ): Promise<void> {
        event.preventDefault()

        if (processingProjectId !== null) {
            return
        }

        const normalizedTitle = editTitle.trim()

        if (!normalizedTitle) {
            setError('Название проекта не может быть пустым.')
            return
        }

        setProcessingProjectId(projectId)
        setError('')

        try {
            const updatedProject = await window.sephira.updateProject({
                id: projectId,
                title: normalizedTitle,
                description: editDescription.trim(),
                status: editStatus,
            })

            setProjects((currentProjects) =>
                currentProjects.map((project) =>
                    project.id === updatedProject.id
                        ? updatedProject
                        : project,
                ),
            )

            cancelEditing()
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось сохранить проект',
            )
        } finally {
            setProcessingProjectId(null)
        }
    }

    async function handleDeleteProject(projectId: string): Promise<void> {
        if (processingProjectId !== null) {
            return
        }

        const confirmed = window.confirm(
            'Удалить проект? Это действие нельзя отменить.',
        )

        if (!confirmed) {
            return
        }

        setProcessingProjectId(projectId)
        setError('')

        try {
            await window.sephira.deleteProject({
                id: projectId,
            })

            setProjects((currentProjects) =>
                currentProjects.filter(
                    (project) => project.id !== projectId,
                ),
            )

            setRelations((currentRelations) =>
                currentRelations.filter(
                    (relation) =>
                        relation.sourceId !== projectId &&
                        relation.targetId !== projectId,
                ),
            )

            if (editingProjectId === projectId) {
                cancelEditing()
            }
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось удалить проект',
            )
        } finally {
            setProcessingProjectId(null)
        }
    }

    function getProjectTasks(projectId: string): TaskDTO[] {
        const taskIds = new Set(
            relations
                .filter((relation) =>
                    relation.type === 'task_project' &&
                    relation.targetId === projectId,
                )
                .map((relation) => relation.sourceId),
        )

        return tasks.filter((task) => taskIds.has(task.id))
    }

    const activeCount = projects.filter(
        (project) => project.status === 'active',
    ).length

    const completedCount = projects.filter(
        (project) => project.status === 'completed',
    ).length

    const linkedTaskCount = relations.filter(
        (relation) => relation.type === 'task_project',
    ).length

    const completedTaskCount = tasks.filter((task) =>
        task.status === 'completed' &&
        relations.some((relation) =>
            relation.type === 'task_project' &&
            relation.sourceId === task.id,
        ),
    ).length

    return (
        <div className="projects-page">
            <section className="page-heading">
                <div>
                    <div className="eyebrow">
                        PERSONAL WORKSPACE
                    </div>

                    <h1>Проекты</h1>

                    <p>
                        Объединяй задачи вокруг больших направлений работы.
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
                    <span className="stat-label">ВСЕГО ПРОЕКТОВ</span>
                    <strong>{projects.length}</strong>
                    <span className="stat-caption">
                        Создано в системе
                    </span>
                </div>

                <div className="stat-card">
                    <span className="stat-label">АКТИВНЫЕ</span>
                    <strong>{activeCount}</strong>
                    <span className="stat-caption">
                        В работе
                    </span>
                </div>

                <div className="stat-card">
                    <span className="stat-label">ЗАВЕРШЕНО</span>
                    <strong>{completedCount}</strong>
                    <span className="stat-caption">
                        Успешно завершённые
                    </span>
                </div>
            </section>

            <section className="projects-section">
                <div className="section-heading">
                    <div>
                        <h2>Задачи проектов</h2>
                        <p>
                            Общий прогресс связанных задач.
                        </p>
                    </div>
                </div>

                <div className="project-task-summary">
                    <div>
                        <span>ЗАДАЧ В ПРОЕКТАХ</span>
                        <strong>{linkedTaskCount}</strong>
                    </div>

                    <div>
                        <span>ЗАВЕРШЕНО</span>
                        <strong>{completedTaskCount}</strong>
                    </div>

                    <div>
                        <span>ОСТАЛОСЬ</span>
                        <strong>
                            {Math.max(linkedTaskCount - completedTaskCount, 0)}
                        </strong>
                    </div>
                </div>
            </section>

            <section className="projects-section">
                <div className="section-heading">
                    <div>
                        <h2>Новый проект</h2>
                        <p>
                            Создай отдельное пространство для работы.
                        </p>
                    </div>
                </div>

                <form
                    className="create-project-form"
                    onSubmit={(event) => {
                        void handleCreateProject(event)
                    }}
                >
                    <input
                        className="project-title-input"
                        value={title}
                        onChange={(event) => setTitle(event.target.value)}
                        placeholder="Название проекта..."
                        maxLength={200}
                        disabled={isSubmitting}
                    />

                    <textarea
                        className="project-description-input"
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        placeholder="Описание проекта (необязательно)"
                        maxLength={2000}
                        disabled={isSubmitting}
                    />

                    <button
                        className="project-submit-button"
                        type="submit"
                        disabled={isSubmitting || !title.trim()}
                    >
                        {isSubmitting ? 'Создание...' : '+ Создать проект'}
                    </button>
                </form>
            </section>

            {error && (
                <div className="app-error">
                    {error}
                </div>
            )}

            <section className="projects-section">
                <div className="section-heading">
                    <div>
                        <h2>Мои проекты</h2>
                        <p>
                            Проекты, их задачи и текущее состояние.
                        </p>
                    </div>

                    <span className="section-counter">
                        {projects.length} PROJECTS
                    </span>
                </div>

                {isLoading ? (
                    <div className="projects-empty">
                        Загрузка проектов...
                    </div>
                ) : projects.length === 0 ? (
                    <div className="projects-empty">
                        <span className="projects-empty-icon">▦</span>
                        <strong>Пока нет проектов</strong>
                        <p>
                            Создай первый проект, чтобы организовать свою работу.
                        </p>
                    </div>
                ) : (
                    <div className="projects-list">
                        {projects.map((project) => {
                            const isEditing = editingProjectId === project.id
                            const isProcessing = processingProjectId === project.id
                            const isAnyProcessing = processingProjectId !== null

                            const projectTasks = getProjectTasks(project.id)

                            const projectCompletedCount = projectTasks.filter(
                                (task) => task.status === 'completed',
                            ).length

                            const projectProgress = projectTasks.length > 0
                                ? Math.round(
                                    (projectCompletedCount / projectTasks.length) * 100,
                                )
                                : 0

                            return (
                                <article
                                    className={`project-card ${isEditing ? 'project-card-editing' : ''}`}
                                    key={project.id}
                                >
                                    <div className="project-card-mark">
                                        ◈
                                    </div>

                                    <div className="project-card-content">
                                        {isEditing ? (
                                            <form
                                                className="edit-project-form"
                                                onSubmit={(event) => {
                                                    void handleUpdateProject(
                                                        event,
                                                        project.id,
                                                    )
                                                }}
                                            >
                                                <input
                                                    className="project-title-input"
                                                    value={editTitle}
                                                    onChange={(event) => {
                                                        setEditTitle(event.target.value)
                                                    }}
                                                    maxLength={200}
                                                    placeholder="Название проекта"
                                                    disabled={isProcessing}
                                                />

                                                <textarea
                                                    className="project-description-input"
                                                    value={editDescription}
                                                    onChange={(event) => {
                                                        setEditDescription(event.target.value)
                                                    }}
                                                    maxLength={2000}
                                                    placeholder="Описание проекта"
                                                    disabled={isProcessing}
                                                />

                                                <label className="project-status-field">
                                                    <span>Статус проекта</span>

                                                    <select
                                                        value={editStatus}
                                                        onChange={(event) => {
                                                            setEditStatus(
                                                                event.target.value as ProjectStatus,
                                                            )
                                                        }}
                                                        disabled={isProcessing}
                                                    >
                                                        <option value="active">Активный</option>
                                                        <option value="on_hold">Приостановлен</option>
                                                        <option value="completed">Завершён</option>
                                                        <option value="archived">В архиве</option>
                                                    </select>
                                                </label>

                                                <div className="project-actions">
                                                    <button
                                                        className="project-submit-button"
                                                        type="submit"
                                                        disabled={
                                                            isProcessing ||
                                                            !editTitle.trim()
                                                        }
                                                    >
                                                        {isProcessing
                                                            ? 'Сохранение...'
                                                            : 'Сохранить'}
                                                    </button>

                                                    <button
                                                        className="project-cancel-button"
                                                        type="button"
                                                        disabled={isProcessing}
                                                        onClick={cancelEditing}
                                                    >
                                                        Отмена
                                                    </button>
                                                </div>
                                            </form>
                                        ) : (
                                            <>
                                                <div className="project-card-heading">
                                                    <h3>{project.title}</h3>

                                                    <span
                                                        className={`project-status project-status-${project.status}`}
                                                    >
                                                        {getProjectStatusLabel(project.status)}
                                                    </span>
                                                </div>

                                                {project.description ? (
                                                    <p className="project-description">
                                                        {project.description}
                                                    </p>
                                                ) : (
                                                    <p className="project-description project-description-empty">
                                                        Описание отсутствует
                                                    </p>
                                                )}

                                                <div className="project-progress">
                                                    <div className="project-progress-heading">
                                                        <span>Прогресс проекта</span>
                                                        <strong>{projectProgress}%</strong>
                                                    </div>

                                                    <div className="project-progress-track">
                                                        <div
                                                            className="project-progress-value"
                                                            style={{
                                                                width: `${projectProgress}%`,
                                                            }}
                                                        />
                                                    </div>

                                                    <span className="project-progress-caption">
                                                        {projectCompletedCount} из {projectTasks.length} задач завершено
                                                    </span>
                                                </div>

                                                <div className="project-tasks">
                                                    <div className="project-tasks-heading">
                                                        <strong>Задачи проекта</strong>
                                                        <span>{projectTasks.length}</span>
                                                    </div>

                                                    {projectTasks.length === 0 ? (
                                                        <p className="project-no-tasks">
                                                            Пока нет назначенных задач.
                                                            Добавь задачу и выбери этот проект.
                                                        </p>
                                                    ) : (
                                                        <div className="project-task-list">
                                                            {projectTasks.map((task) => (
                                                                <div
                                                                    className="project-task-item"
                                                                    key={task.id}
                                                                >
                                                                    <div className={`project-task-status project-task-status-${task.status}`}>
                                                                        {task.status === 'completed'
                                                                            ? '✓'
                                                                            : task.status === 'in_progress'
                                                                                ? '◷'
                                                                                : '○'}
                                                                    </div>

                                                                    <div className="project-task-info">
                                                                        <button
                                                                            className="project-task-title-button"
                                                                            type="button"
                                                                            onClick={() => onOpenTaskDetails(task.id)}
                                                                        >
                                                                            {task.title}
                                                                        </button>

                                                                        {task.dueDate && (
                                                                            <span>
                                                                                Срок: {formatProjectDate(`${task.dueDate}T00:00:00`)}
                                                                            </span>
                                                                        )}
                                                                    </div>

                                                                    <span className={`project-task-label project-task-label-${task.status}`}>
                                                                        {getTaskStatusLabel(task.status)}
                                                                    </span>

                                                                    <div className="project-task-actions">
                                                                        <button
                                                                            className="project-task-action-button"
                                                                            type="button"
                                                                            onClick={() => onOpenTaskDetails(task.id)}
                                                                        >
                                                                            Открыть
                                                                        </button>

                                                                        <button
                                                                            className="project-task-action-button project-task-focus-button"
                                                                            type="button"
                                                                            onClick={() => onStartFocus(task.id)}
                                                                        >
                                                                            ◷ Фокус
                                                                        </button>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                <span className="project-created">
                                                    Создан: {formatProjectDate(project.createdAt)}
                                                </span>
                                            </>
                                        )}
                                    </div>

                                    {!isEditing && (
                                        <div className="project-actions">
                                            <button
                                                className="project-action-button"
                                                type="button"
                                                disabled={isAnyProcessing}
                                                onClick={() => startEditing(project)}
                                            >
                                                Изменить
                                            </button>

                                            <button
                                                className="project-delete-button"
                                                type="button"
                                                disabled={isAnyProcessing}
                                                onClick={() => {
                                                    void handleDeleteProject(project.id)
                                                }}
                                            >
                                                {isProcessing ? '...' : 'Удалить'}
                                            </button>
                                        </div>
                                    )}
                                </article>
                            )
                        })}
                    </div>
                )}
            </section>
        </div>
    )
}

export default ProjectsPage
