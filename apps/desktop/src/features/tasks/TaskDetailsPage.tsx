import type { FocusSessionDTO, TaskDTO } from '../../electron'

import './TaskDetailsPage.css'

interface TaskDetailsPageProps {
    task: TaskDTO
    sessions: FocusSessionDTO[]
    onBack: () => void
    onFocus: () => void
    onEdit: () => void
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

function TaskDetailsPage({
    task,
    sessions,
    onBack,
    onFocus,
    onEdit,
}: TaskDetailsPageProps) {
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

    const statusLabel =
        task.status === 'completed'
            ? 'Завершена'
            : task.status === 'in_progress'
                ? 'В процессе'
                : 'К выполнению'

    return (
        <div className="task-details-page">
            <button
                className="task-details-back"
                type="button"
                onClick={onBack}
            >
                ← Назад к задачам
            </button>

            <header className="task-details-header">
                <div>
                    <div className="eyebrow">TASK DETAILS</div>
                    <h1>{task.title}</h1>
                    <span className={`task-details-status status-${task.status}`}>
                        {statusLabel}
                    </span>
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
