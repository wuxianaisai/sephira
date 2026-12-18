import { useEffect, useState } from 'react'

import type { FormEvent } from 'react'
import type { TaskDTO, TaskStatus } from './electron'

import './App.css'

function App() {
  const [tasks, setTasks] = useState<TaskDTO[]>([])
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [appVersion, setAppVersion] = useState('')
  const [isLoading, setIsLoading] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [processingTaskId, setProcessingTaskId] = useState<string | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    async function initialize(): Promise<void> {
      try {
        const [loadedTasks, version] = await Promise.all([
          window.sephira.listTasks(),
          window.sephira.getAppVersion(),
        ])

        setTasks(loadedTasks)
        setAppVersion(version)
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

  async function handleCreateTask(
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
      const task = await window.sephira.createTask({
        title: normalizedTitle,
        description: description.trim() || undefined,
      })

      setTasks((currentTasks) => [
        task,
        ...currentTasks,
      ])

      setTitle('')
      setDescription('')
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

  async function handleUpdateTaskStatus(
    taskId: string,
    status: TaskStatus,
  ): Promise<void> {
    if (processingTaskId !== null) {
      return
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

  const completedCount = tasks.filter(
    (task) => task.status === 'completed',
  ).length

  const activeCount = tasks.length - completedCount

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

          <button className="nav-item active" type="button">
            <span className="nav-icon">◈</span>
            <span>Мои задачи</span>
            <span className="nav-count">{tasks.length}</span>
          </button>

          <button className="nav-item" type="button" disabled>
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

          <button className="nav-item" type="button" disabled>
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
            Workspace <span>/</span> Мои задачи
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
              <span className="stat-label">
                ВСЕГО ЗАДАЧ
              </span>

              <strong>{tasks.length}</strong>

              <span className="stat-caption">
                Создано в системе
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">
                АКТИВНЫЕ
              </span>

              <strong>{activeCount}</strong>

              <span className="stat-caption">
                Ожидают выполнения
              </span>
            </div>

            <div className="stat-card">
              <span className="stat-label">
                ЗАВЕРШЕНО
              </span>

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
                {tasks.length} ITEMS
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
              </div>

              <button
                className="create-task-button"
                type="submit"
                disabled={!title.trim() || isSubmitting}
              >
                {isSubmitting ? 'Создание...' : '+ Создать'}
              </button>
            </form>

            {error && (
              <div className="error-message">
                {error}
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
            ) : (
              <div className="task-list">
                {tasks.map((task) => {
                  const isProcessing = processingTaskId === task.id
                  const isAnyTaskProcessing = processingTaskId !== null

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
                      className="task-card"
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
                        <strong>{task.title}</strong>

                        {task.description && (
                          <p>{task.description}</p>
                        )}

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
                      </div>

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
                          className="task-action-button"
                          type="button"
                          disabled={isAnyTaskProcessing}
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
                          disabled={isAnyTaskProcessing}
                          onClick={() => {
                            void handleDeleteTask(task.id)
                          }}
                        >
                          {isProcessing ? '...' : 'Удалить'}
                        </button>
                      </div>
                    </article>
                  )
                })}
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

export default App
