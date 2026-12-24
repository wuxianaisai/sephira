import type {
    FocusSessionDTO,
    TaskDTO,
    TaskPriority,
} from '../../electron'

import './TodayPage.css'

interface TodayPageProps {
    tasks: TaskDTO[]
    sessions: FocusSessionDTO[]
    onOpenTaskDetails: (taskId: string) => void
    onStartFocus: (taskId: string) => void
    onOpenTasks: () => void
}

function getLocalDate(): string {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
}

function getLocalDateFromTimestamp(value: string): string {
    const date = new Date(value)
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')

    return `${year}-${month}-${day}`
}

function formatDate(value: string): string {
    const [year, month, day] = value.split('-').map(Number)

    return new Intl.DateTimeFormat('ru-RU', {
        day: 'numeric',
        month: 'short',
    }).format(new Date(year, month - 1, day))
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

function formatTime(value: string): string {
    return new Intl.DateTimeFormat('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
    }).format(new Date(value))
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

function getStatusLabel(status: TaskDTO['status']): string {
    const labels: Record<TaskDTO['status'], string> = {
        todo: 'К выполнению',
        in_progress: 'В процессе',
        completed: 'Завершена',
    }

    return labels[status]
}

function getTaskDeadlineLabel(
    dueDate: string | null,
    today: string,
): string {
    if (!dueDate) {
        return 'Без срока'
    }

    if (dueDate < today) {
        return `Просрочено · ${formatDate(dueDate)}`
    }

    if (dueDate === today) {
        return 'Срок сегодня'
    }

    return `Срок · ${formatDate(dueDate)}`
}

function getTaskUrgency(task: TaskDTO, today: string): number {
    if (task.dueDate !== null && task.dueDate < today) {
        return 0
    }

    if (task.dueDate === today) {
        return 1
    }

    if (task.status === 'in_progress') {
        return 2
    }

    if (task.dueDate !== null) {
        return 3
    }

    return 4
}

function sortTasks(tasks: TaskDTO[], today: string): TaskDTO[] {
    const priorityOrder: Record<TaskPriority, number> = {
        low: 1,
        medium: 2,
        high: 3,
        urgent: 4,
    }

    return [...tasks].sort((a, b) => {
        const urgencyDifference =
            getTaskUrgency(a, today) - getTaskUrgency(b, today)

        if (urgencyDifference !== 0) {
            return urgencyDifference
        }

        const priorityDifference =
            priorityOrder[b.priority] - priorityOrder[a.priority]

        if (priorityDifference !== 0) {
            return priorityDifference
        }

        return new Date(b.createdAt).getTime() -
            new Date(a.createdAt).getTime()
    })
}

function TodayPage({
    tasks,
    sessions,
    onOpenTaskDetails,
    onStartFocus,
    onOpenTasks,
}: TodayPageProps) {
    const today = getLocalDate()

    const activeTasks = tasks.filter(
        (task) => task.status !== 'completed',
    )

    const overdueCount = activeTasks.filter(
        (task) => task.dueDate !== null && task.dueDate < today,
    ).length

    const dueTodayCount = activeTasks.filter(
        (task) => task.dueDate === today,
    ).length

    const todaySessions = sessions
        .filter(
            (session) =>
                getLocalDateFromTimestamp(session.startedAt) === today,
        )
        .sort(
            (a, b) =>
                new Date(b.startedAt).getTime() -
                new Date(a.startedAt).getTime(),
        )

    const focusTodaySeconds = todaySessions.reduce(
        (total, session) => total + session.durationSeconds,
        0,
    )

    const priorityTasks = sortTasks(activeTasks, today)
    const visibleTasks = priorityTasks.slice(0, 8)

    const taskTitles = new Map(
        tasks.map((task) => [task.id, task.title]),
    )

    const formattedToday = new Intl.DateTimeFormat('ru-RU', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    }).format(new Date())

    return (
        <div className="today-page">
            <section className="today-heading">
                <div>
                    <div className="eyebrow">
                        PERSONAL WORKSPACE
                    </div>

                    <h1>Сегодня</h1>

                    <p>
                        Сосредоточься на главном и двигайся последовательно.
                    </p>
                </div>

                <div className="today-date">
                    {formattedToday}
                </div>
            </section>

            <section className="today-stats">
                <article className="today-stat">
                    <span className="today-stat-label">
                        ПРОСРОЧЕНО
                    </span>

                    <strong className={overdueCount > 0
                        ? 'today-stat-warning'
                        : ''}
                    >
                        {overdueCount}
                    </strong>

                    <span className="today-stat-caption">
                        Требуют внимания
                    </span>
                </article>

                <article className="today-stat">
                    <span className="today-stat-label">
                        НА СЕГОДНЯ
                    </span>

                    <strong>
                        {dueTodayCount}
                    </strong>

                    <span className="today-stat-caption">
                        Задачи с сегодняшним сроком
                    </span>
                </article>

                <article className="today-stat">
                    <span className="today-stat-label">
                        ВРЕМЯ ФОКУСА
                    </span>

                    <strong>
                        {formatDuration(focusTodaySeconds)}
                    </strong>

                    <span className="today-stat-caption">
                        Записано за сегодня
                    </span>
                </article>
            </section>

            <div className="today-layout">
                <section className="today-section">
                    <div className="today-section-heading">
                        <div>
                            <h2>Приоритетные задачи</h2>

                            <p>
                                Сначала просроченные и ближайшие по сроку.
                            </p>
                        </div>

                        <span className="today-section-count">
                            {activeTasks.length} ACTIVE
                        </span>
                    </div>

                    {visibleTasks.length === 0 ? (
                        <div className="today-empty">
                            <span className="today-empty-icon">◇</span>

                            <strong>
                                Активных задач нет
                            </strong>

                            <p>
                                Можно создать новую задачу или спланировать
                                следующий этап работы.
                            </p>

                            <button
                                type="button"
                                onClick={onOpenTasks}
                            >
                                Перейти к задачам
                            </button>
                        </div>
                    ) : (
                        <div className="today-task-list">
                            {visibleTasks.map((task) => {
                                const isOverdue =
                                    task.dueDate !== null &&
                                    task.dueDate < today

                                return (
                                    <article
                                        className="today-task-card"
                                        key={task.id}
                                    >
                                        <div className="today-task-main">
                                            <div className="today-task-heading">
                                                <button
                                                    className="today-task-title"
                                                    type="button"
                                                    onClick={() =>
                                                        onOpenTaskDetails(task.id)
                                                    }
                                                >
                                                    {task.title}
                                                </button>

                                                <span
                                                    className={`today-priority today-priority-${task.priority}`}
                                                >
                                                    {getPriorityLabel(task.priority)}
                                                </span>
                                            </div>

                                            {task.description && (
                                                <p className="today-task-description">
                                                    {task.description}
                                                </p>
                                            )}

                                            <div className="today-task-meta">
                                                <span
                                                    className={`today-task-deadline ${isOverdue
                                                            ? 'today-task-overdue'
                                                            : ''
                                                        }`}
                                                >
                                                    {getTaskDeadlineLabel(
                                                        task.dueDate,
                                                        today,
                                                    )}
                                                </span>

                                                <span className="today-task-status">
                                                    {getStatusLabel(task.status)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="today-task-actions">
                                            <button
                                                className="today-focus-button"
                                                type="button"
                                                onClick={() =>
                                                    onStartFocus(task.id)
                                                }
                                            >
                                                ◷ Фокус
                                            </button>

                                            <button
                                                className="today-open-button"
                                                type="button"
                                                onClick={() =>
                                                    onOpenTaskDetails(task.id)
                                                }
                                            >
                                                Открыть
                                            </button>
                                        </div>
                                    </article>
                                )
                            })}
                        </div>
                    )}

                    {activeTasks.length > visibleTasks.length && (
                        <button
                            className="today-all-tasks-button"
                            type="button"
                            onClick={onOpenTasks}
                        >
                            Все задачи
                            <span>→</span>
                        </button>
                    )}
                </section>

                <aside className="today-side-column">
                    <section className="today-section today-focus-summary">
                        <div className="today-section-heading">
                            <div>
                                <h2>Фокус за день</h2>
                                <p>
                                    Завершённые рабочие сессии.
                                </p>
                            </div>
                        </div>

                        <div className="today-focus-total">
                            <span>ИТОГО</span>

                            <strong>
                                {formatDuration(focusTodaySeconds)}
                            </strong>
                        </div>

                        <div className="today-focus-session-count">
                            {todaySessions.length}{' '}
                            {todaySessions.length === 1
                                ? 'сессия'
                                : todaySessions.length >= 2 &&
                                    todaySessions.length <= 4
                                    ? 'сессии'
                                    : 'сессий'}
                        </div>
                    </section>

                    <section className="today-section">
                        <div className="today-section-heading">
                            <div>
                                <h2>Последние сессии</h2>
                                <p>
                                    История фокус-работы за сегодня.
                                </p>
                            </div>
                        </div>

                        {todaySessions.length === 0 ? (
                            <div className="today-session-empty">
                                Пока нет записанных сессий.
                            </div>
                        ) : (
                            <div className="today-session-list">
                                {todaySessions.slice(0, 5).map((session) => {
                                    const taskTitle = session.taskId
                                        ? taskTitles.get(session.taskId)
                                        : undefined

                                    return (
                                        <article
                                            className="today-session-item"
                                            key={session.id}
                                        >
                                            <div className="today-session-icon">
                                                ◷
                                            </div>

                                            <div className="today-session-info">
                                                <strong>
                                                    {taskTitle ??
                                                        (session.taskId
                                                            ? 'Задача удалена'
                                                            : 'Свободный фокус')}
                                                </strong>

                                                <span>
                                                    Начало · {formatTime(session.startedAt)}
                                                </span>
                                            </div>

                                            <span className="today-session-duration">
                                                {formatDuration(session.durationSeconds)}
                                            </span>
                                        </article>
                                    )
                                })}
                            </div>
                        )}
                    </section>
                </aside>
            </div>
        </div>
    )
}

export default TodayPage