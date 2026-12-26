import { useState } from 'react'

import type { FormEvent } from 'react'
import type {
    FocusSessionDTO,
    TaskDTO,
    TaskPriority,
} from '../../electron'

import './TaskDetailsPage.css'

interface TaskDetailsPageProps {
    task: TaskDTO
    sessions: FocusSessionDTO[]
    subtasks: TaskDTO[]
    onBack: () => void
    onFocus: () => void
    onEdit: () => void
    onCreateSubtask: (title: string) => Promise<void>
    onToggleSubtask: (subtask: TaskDTO) => Promise<void>
    onOpenSubtask: (taskId: string) => void
    onRemoveSubtask: (subtaskId: string) => Promise<void>
}

function formatDuration(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60

    const parts: string[] = []

    if (hours > 0) parts.push(`${hours} ч`)
    if (minutes > 0) parts.push(`${minutes} мин`)
    if (seconds > 0 || parts.length === 0) parts.push(`${seconds} сек`)

    return parts.join(' ')
}

function formatDate(value: string): string {
    return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value))
}

function formatDueDate(value: string): string {
    const [year, month, day] = value.split('-').map(Number)

    return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date(year, month - 1, day))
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

function getLocalDate(): string {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
}

function getStatusLabel(status: TaskDTO['status']): string {
    const labels: Record<TaskDTO['status'], string> = {
        todo: 'К выполнению',
        in_progress: 'В процессе',
        completed: 'Завершена',
    }

    return labels[status]
}

function TaskDetailsPage({
    task,
    sessions,
    subtasks,
    onBack,
    onFocus,
    onEdit,
    onCreateSubtask,
    onToggleSubtask,
    onOpenSubtask,
    onRemoveSubtask,
}: TaskDetailsPageProps) {
    const [newSubtaskTitle, setNewSubtaskTitle] = useState('')
    const [isCreatingSubtask, setIsCreatingSubtask] = useState(false)
    const [pendingSubtaskId, setPendingSubtaskId] = useState<string | null>(null)
    const [subtaskError, setSubtaskError] = useState('')

    const taskSessions = sessions
        .filter((session) => session.taskId === task.id)
        .sort(
            (a, b) =>
                new Date(b.startedAt).getTime() -
                new Date(a.startedAt).getTime(),
        )

    const actualSeconds = taskSessions.reduce(
        (total, session) => total + session.durationSeconds,
        0,
    )

    const plannedSeconds = task.estimatedDurationSeconds

    const remainingSeconds = plannedSeconds === null
        ? null
        : Math.max(plannedSeconds - actualSeconds, 0)

    const progressPercent = plannedSeconds === null || plannedSeconds <= 0
        ? null
        : Math.min(100, Math.round((actualSeconds / plannedSeconds) * 100))

    const statusLabel = getStatusLabel(task.status)

    const isOverdue =
        task.dueDate !== null &&
        task.dueDate < getLocalDate() &&
        task.status !== 'completed'

    const completedSubtasks = subtasks.filter(
        (subtask) => subtask.status === 'completed',
    ).length

    const subtaskProgress = subtasks.length > 0
        ? Math.round((completedSubtasks / subtasks.length) * 100)
        : 0

    async function handleCreateSubtask(
        event: FormEvent<HTMLFormElement>,
    ): Promise<void> {
        event.preventDefault()

        const normalizedTitle = newSubtaskTitle.trim()

        if (!normalizedTitle || isCreatingSubtask) {
            return
        }

        setIsCreatingSubtask(true)
        setSubtaskError('')

        try {
            await onCreateSubtask(normalizedTitle)
            setNewSubtaskTitle('')
        } catch (caughtError) {
            setSubtaskError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось создать подзадачу',
            )
        } finally {
            setIsCreatingSubtask(false)
        }
    }

    async function handleToggleSubtask(subtask: TaskDTO): Promise<void> {
        if (pendingSubtaskId !== null) {
            return
        }

        setPendingSubtaskId(subtask.id)
        setSubtaskError('')

        try {
            await onToggleSubtask(subtask)
        } catch (caughtError) {
            setSubtaskError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось изменить статус подзадачи',
            )
        } finally {
            setPendingSubtaskId(null)
        }
    }

    async function handleRemoveSubtask(subtaskId: string): Promise<void> {
        if (pendingSubtaskId !== null) {
            return
        }

        setPendingSubtaskId(subtaskId)
        setSubtaskError('')

        try {
            await onRemoveSubtask(subtaskId)
        } catch (caughtError) {
            setSubtaskError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось отвязать подзадачу',
            )
        } finally {
            setPendingSubtaskId(null)
        }
    }

    return (
        <div className="task-details-page">
            <button
                className="task-details-back"
                type="button"
                onClick={onBack}
            >
                ← Назад
            </button>

            <header className="task-details-header">
                <div>
                    <div className="eyebrow">TASK DETAILS</div>
                    <h1>{task.title}</h1>

                    <div className="task-details-labels">
                        <span className={`task-details-status status-${task.status}`}>
                            {statusLabel}
                        </span>

                        <span className={`priority-label priority-${task.priority}`}>
                            {getPriorityLabel(task.priority)}
                        </span>

                        {task.dueDate && (
                            <span
                                className={`task-due-date ${isOverdue ? 'task-overdue' : ''
                                    }`}
                            >
                                {isOverdue ? 'Просрочена · ' : 'Срок · '}
                                {formatDueDate(task.dueDate)}
                            </span>
                        )}
                    </div>
                </div>

                <div className="task-details-actions">
                    <button
                        className="task-action-button"
                        type="button"
                        onClick={onEdit}
                    >
                        Изменить
                    </button>

                    <button
                        className="task-action-button task-focus-button"
                        type="button"
                        onClick={onFocus}
                    >
                        ◷ Начать фокус
                    </button>
                </div>
            </header>

            <section className="task-details-section">
                <h2>Описание</h2>

                {task.description ? (
                    <p className="task-details-description">
                        {task.description}
                    </p>
                ) : (
                    <p className="task-details-muted">
                        Описание не добавлено.
                    </p>
                )}

                <div className="task-details-dates">
                    <div>
                        <span>Создана</span>
                        <strong>{formatDate(task.createdAt)}</strong>
                    </div>

                    <div>
                        <span>Последнее изменение</span>
                        <strong>{formatDate(task.updatedAt)}</strong>
                    </div>
                </div>
            </section>

            <section className="task-details-section">
                <div className="task-subtasks-heading">
                    <div>
                        <h2>Подзадачи</h2>
                        <p>
                            Разбей большую задачу на конкретные действия.
                        </p>
                    </div>

                    <span className="task-subtasks-counter">
                        {completedSubtasks}/{subtasks.length} ВЫПОЛНЕНО
                    </span>
                </div>

                {subtasks.length > 0 && (
                    <div className="task-subtasks-progress">
                        <div className="task-subtasks-progress-heading">
                            <span>Прогресс</span>
                            <strong>{subtaskProgress}%</strong>
                        </div>

                        <div className="task-subtasks-progress-track">
                            <div
                                className="task-subtasks-progress-value"
                                style={{ width: `${subtaskProgress}%` }}
                            />
                        </div>
                    </div>
                )}

                <form
                    className="task-subtask-form"
                    onSubmit={(event) => {
                        void handleCreateSubtask(event)
                    }}
                >
                    <input
                        type="text"
                        value={newSubtaskTitle}
                        onChange={(event) => {
                            setNewSubtaskTitle(event.target.value)
                        }}
                        placeholder="Название новой подзадачи..."
                        maxLength={200}
                        disabled={isCreatingSubtask}
                    />

                    <button
                        type="submit"
                        disabled={!newSubtaskTitle.trim() || isCreatingSubtask}
                    >
                        {isCreatingSubtask ? 'Создание...' : '+ Добавить'}
                    </button>
                </form>

                {subtaskError && (
                    <div className="task-subtask-error">
                        {subtaskError}
                    </div>
                )}

                {subtasks.length === 0 ? (
                    <div className="task-subtasks-empty">
                        <span>◇</span>
                        <strong>Подзадач пока нет</strong>
                        <p>
                            Добавь первое действие, из которого состоит эта задача.
                        </p>
                    </div>
                ) : (
                    <div className="task-subtask-list">
                        {subtasks.map((subtask) => {
                            const isCompleted = subtask.status === 'completed'
                            const isPending = pendingSubtaskId === subtask.id

                            return (
                                <article
                                    className={`task-subtask-row ${isCompleted ? 'is-completed' : ''
                                        }`}
                                    key={subtask.id}
                                >
                                    <button
                                        className={`task-subtask-check ${isCompleted ? 'is-checked' : ''
                                            }`}
                                        type="button"
                                        aria-label={
                                            isCompleted
                                                ? 'Вернуть подзадачу в работу'
                                                : 'Завершить подзадачу'
                                        }
                                        disabled={isPending || pendingSubtaskId !== null}
                                        onClick={() => {
                                            void handleToggleSubtask(subtask)
                                        }}
                                    >
                                        {isCompleted ? '✓' : ''}
                                    </button>

                                    <div className="task-subtask-main">
                                        <button
                                            className="task-subtask-title"
                                            type="button"
                                            onClick={() => onOpenSubtask(subtask.id)}
                                        >
                                            {subtask.title}
                                        </button>

                                        <span className="task-subtask-status">
                                            {getStatusLabel(subtask.status)}
                                        </span>
                                    </div>

                                    <button
                                        className="task-subtask-remove"
                                        type="button"
                                        disabled={isPending || pendingSubtaskId !== null}
                                        onClick={() => {
                                            void handleRemoveSubtask(subtask.id)
                                        }}
                                    >
                                        {isPending ? '...' : 'Отвязать'}
                                    </button>
                                </article>
                            )
                        })}
                    </div>
                )}
            </section>

            <section className="task-details-section">
                <h2>Учёт времени</h2>

                <div className="task-details-time-grid">
                    {plannedSeconds !== null && (
                        <div className="task-details-time-card">
                            <span>ПЛАН</span>
                            <strong>{formatDuration(plannedSeconds)}</strong>
                        </div>
                    )}

                    <div className="task-details-time-card">
                        <span>ФАКТИЧЕСКИ</span>
                        <strong>{formatDuration(actualSeconds)}</strong>
                    </div>

                    {remainingSeconds !== null && (
                        <div className="task-details-time-card">
                            <span>ОСТАЛОСЬ</span>
                            <strong>{formatDuration(remainingSeconds)}</strong>
                        </div>
                    )}
                </div>

                {progressPercent !== null && (
                    <div className="task-details-progress">
                        <div className="task-details-progress-heading">
                            <span>Выполнение плана</span>
                            <strong>{progressPercent}%</strong>
                        </div>

                        <div className="task-details-progress-track">
                            <div
                                className="task-details-progress-value"
                                style={{ width: `${progressPercent}%` }}
                            />
                        </div>
                    </div>
                )}
            </section>

            <section className="task-details-section">
                <div className="task-details-history-heading">
                    <div>
                        <h2>История фокус-сессий</h2>
                        <p>Рабочее время, записанное для этой задачи</p>
                    </div>

                    <span>{taskSessions.length} SESSIONS</span>
                </div>

                {taskSessions.length === 0 ? (
                    <div className="task-details-empty">
                        <span>◷</span>
                        <strong>Пока нет записанных сессий</strong>
                        <p>Запусти фокус, чтобы начать учитывать время задачи.</p>
                    </div>
                ) : (
                    <div className="task-session-list">
                        {taskSessions.map((session) => (
                            <article
                                className="task-session-item"
                                key={session.id}
                            >
                                <div className="task-session-icon">◷</div>

                                <div className="task-session-info">
                                    <strong>
                                        {formatDate(session.startedAt)}
                                    </strong>
                                    <span>
                                        Завершена: {formatDate(session.endedAt)}
                                    </span>
                                </div>

                                <strong className="task-session-duration">
                                    {formatDuration(session.durationSeconds)}
                                </strong>
                            </article>
                        ))}
                    </div>
                )}
            </section>
        </div>
    )
}

export default TaskDetailsPage