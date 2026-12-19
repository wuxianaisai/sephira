import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import type { TaskDTO, FocusSessionDTO } from '../../electron'

import './FocusPage.css'

type TimerMode = 'free' | 'pomodoro'
type TimerStatus = 'idle' | 'running' | 'paused'
type PomodoroPhase = 'work' | 'short-break' | 'long-break'

interface FocusPageProps {
    tasks: TaskDTO[]
    initialTaskId: string | null
    onBack: () => void
}

function formatClock(totalSeconds: number): string {
    const hours = Math.floor(totalSeconds / 3600)
    const minutes = Math.floor((totalSeconds % 3600) / 60)
    const seconds = totalSeconds % 60

    return [hours, minutes, seconds]
        .map((value) => String(value).padStart(2, '0'))
        .join(':')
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

function getPhaseLabel(phase: PomodoroPhase): string {
    switch (phase) {
        case 'work':
            return 'Время работать'
        case 'short-break':
            return 'Короткий перерыв'
        case 'long-break':
            return 'Длинный перерыв'
    }
}

function FocusPage({
    tasks,
    initialTaskId,
    onBack,
}: FocusPageProps) {
    const [mode, setMode] = useState<TimerMode>('free')
    const [status, setStatus] = useState<TimerStatus>('idle')
    const [phase, setPhase] = useState<PomodoroPhase>('work')

    const [selectedTaskId, setSelectedTaskId] = useState(
        initialTaskId ?? '',
    )

    const [freeHours, setFreeHours] = useState('1')
    const [freeMinutes, setFreeMinutes] = useState('0')

    const [workMinutes, setWorkMinutes] = useState('25')
    const [shortBreakMinutes, setShortBreakMinutes] = useState('5')
    const [longBreakMinutes, setLongBreakMinutes] = useState('15')
    const [cyclesBeforeLongBreak, setCyclesBeforeLongBreak] = useState('4')

    const [completedCycles, setCompletedCycles] = useState(0)
    const [remainingSeconds, setRemainingSeconds] = useState(0)
    const [segmentStartedAt, setSegmentStartedAt] = useState<number | null>(null)
    const [endsAt, setEndsAt] = useState<number | null>(null)

    const [sessions, setSessions] = useState<FocusSessionDTO[]>([])
    const [isLoadingSessions, setIsLoadingSessions] = useState(true)
    const [error, setError] = useState('')
    const [isSaving, setIsSaving] = useState(false)

    const completionHandledRef = useRef(false)

    const selectedTask = tasks.find(
        (task) => task.id === selectedTaskId,
    ) ?? null

    const freeDurationSeconds = useMemo(() => {
        const hours = freeHours.trim() === '' ? 0 : Number(freeHours)
        const minutes = freeMinutes.trim() === '' ? 0 : Number(freeMinutes)

        if (
            !Number.isSafeInteger(hours) ||
            hours < 0 ||
            !Number.isSafeInteger(minutes) ||
            minutes < 0 ||
            minutes > 59
        ) {
            return 0
        }

        const seconds = hours * 3600 + minutes * 60

        return Number.isSafeInteger(seconds) ? seconds : 0
    }, [freeHours, freeMinutes])

    const pomodoroSettings = useMemo(() => {
        const work = Number(workMinutes)
        const shortBreak = Number(shortBreakMinutes)
        const longBreak = Number(longBreakMinutes)
        const cycles = Number(cyclesBeforeLongBreak)

        const valid =
            Number.isSafeInteger(work) &&
            work > 0 &&
            Number.isSafeInteger(shortBreak) &&
            shortBreak > 0 &&
            Number.isSafeInteger(longBreak) &&
            longBreak > 0 &&
            Number.isSafeInteger(cycles) &&
            cycles > 0

        return {
            valid,
            workSeconds: work * 60,
            shortBreakSeconds: shortBreak * 60,
            longBreakSeconds: longBreak * 60,
            cycles,
        }
    }, [
        workMinutes,
        shortBreakMinutes,
        longBreakMinutes,
        cyclesBeforeLongBreak,
    ])

    const selectedTaskSessions = useMemo(() => {
        if (!selectedTaskId) {
            return sessions.filter((session) => session.taskId === null)
        }

        return sessions.filter(
            (session) => session.taskId === selectedTaskId,
        )
    }, [sessions, selectedTaskId])

    const selectedTaskTotalSeconds = selectedTaskSessions.reduce(
        (total, session) => total + session.durationSeconds,
        0,
    )

    useEffect(() => {
        let cancelled = false

        async function loadSessions(): Promise<void> {
            try {
                const loadedSessions = await window.sephira.listFocusSessions()

                if (!cancelled) {
                    setSessions(loadedSessions)
                }
            } catch (caughtError) {
                if (!cancelled) {
                    setError(
                        caughtError instanceof Error
                            ? caughtError.message
                            : 'Не удалось загрузить историю фокуса',
                    )
                }
            } finally {
                if (!cancelled) {
                    setIsLoadingSessions(false)
                }
            }
        }

        void loadSessions()

        return () => {
            cancelled = true
        }
    }, [])

    const saveWorkSession = useCallback(async (
        startedAt: number,
        endedAt: number,
    ): Promise<void> => {
        const durationSeconds = Math.floor(
            (endedAt - startedAt) / 1000,
        )

        if (durationSeconds <= 0) {
            return
        }

        setIsSaving(true)

        try {
            const session = await window.sephira.createFocusSession({
                taskId: selectedTaskId || null,
                startedAt: new Date(startedAt).toISOString(),
                endedAt: new Date(endedAt).toISOString(),
                durationSeconds,
            })

            setSessions((currentSessions) => [
                session,
                ...currentSessions,
            ])
        } catch (caughtError) {
            setError(
                caughtError instanceof Error
                    ? caughtError.message
                    : 'Не удалось сохранить рабочую сессию',
            )
        } finally {
            setIsSaving(false)
        }
    }, [selectedTaskId])

    function beginSegment(durationSeconds: number): void {
        const now = Date.now()

        completionHandledRef.current = false
        setRemainingSeconds(durationSeconds)
        setSegmentStartedAt(now)
        setEndsAt(now + durationSeconds * 1000)
        setStatus('running')
    }

    function handleStart(): void {
        setError('')

        if (status === 'paused') {
            if (remainingSeconds <= 0) {
                return
            }

            beginSegment(remainingSeconds)
            return
        }

        if (mode === 'free') {
            if (freeDurationSeconds <= 0) {
                setError('Укажи длительность свободного таймера.')
                return
            }

            setPhase('work')
            setCompletedCycles(0)
            beginSegment(freeDurationSeconds)
            return
        }

        if (!pomodoroSettings.valid) {
            setError('Проверь настройки интервалов Pomodoro.')
            return
        }

        setPhase('work')
        setCompletedCycles(0)
        beginSegment(pomodoroSettings.workSeconds)
    }

    async function handlePause(): Promise<void> {
        if (status !== 'running' || endsAt === null) {
            return
        }

        const now = Date.now()
        const actualEnd = Math.min(now, endsAt)
        const nextRemaining = Math.max(
            0,
            Math.ceil((endsAt - now) / 1000),
        )

        completionHandledRef.current = true

        setRemainingSeconds(nextRemaining)
        setSegmentStartedAt(null)
        setEndsAt(null)
        setStatus('paused')

        if (phase === 'work' && segmentStartedAt !== null) {
            await saveWorkSession(segmentStartedAt, actualEnd)
        }
    }

    async function handleStop(): Promise<void> {
        const wasRunning = status === 'running'
        const currentPhase = phase
        const currentStartedAt = segmentStartedAt
        const currentEndsAt = endsAt

        completionHandledRef.current = true

        setStatus('idle')
        setPhase('work')
        setCompletedCycles(0)
        setRemainingSeconds(0)
        setSegmentStartedAt(null)
        setEndsAt(null)

        if (
            wasRunning &&
            currentPhase === 'work' &&
            currentStartedAt !== null
        ) {
            const now = Date.now()
            const actualEnd = currentEndsAt === null
                ? now
                : Math.min(now, currentEndsAt)

            await saveWorkSession(currentStartedAt, actualEnd)
        }
    }

    useEffect(() => {
        if (status !== 'running' || endsAt === null) {
            return
        }

        const interval = window.setInterval(() => {
            const now = Date.now()
            const nextRemaining = Math.max(
                0,
                Math.ceil((endsAt - now) / 1000),
            )

            setRemainingSeconds(nextRemaining)

            if (
                now < endsAt ||
                completionHandledRef.current
            ) {
                return
            }

            completionHandledRef.current = true

            if (phase === 'work' && segmentStartedAt !== null) {
                void saveWorkSession(segmentStartedAt, endsAt)
            }

            if (mode === 'free') {
                setStatus('idle')
                setRemainingSeconds(0)
                setSegmentStartedAt(null)
                setEndsAt(null)
                return
            }

            const nowAtTransition = Date.now()

            if (phase === 'work') {
                const nextCycles = completedCycles + 1
                const shouldTakeLongBreak =
                    nextCycles % pomodoroSettings.cycles === 0

                const nextPhase: PomodoroPhase = shouldTakeLongBreak
                    ? 'long-break'
                    : 'short-break'

                const nextDuration = shouldTakeLongBreak
                    ? pomodoroSettings.longBreakSeconds
                    : pomodoroSettings.shortBreakSeconds

                setCompletedCycles(nextCycles)
                setPhase(nextPhase)
                setSegmentStartedAt(null)
                setRemainingSeconds(nextDuration)
                setEndsAt(nowAtTransition + nextDuration * 1000)
                completionHandledRef.current = false
            } else {
                const nextDuration = pomodoroSettings.workSeconds

                setPhase('work')
                setSegmentStartedAt(nowAtTransition)
                setRemainingSeconds(nextDuration)
                setEndsAt(nowAtTransition + nextDuration * 1000)
                completionHandledRef.current = false
            }
        }, 200)

        return () => {
            window.clearInterval(interval)
        }
    }, [
        status,
        endsAt,
        phase,
        segmentStartedAt,
        mode,
        completedCycles,
        pomodoroSettings,
        saveWorkSession,
    ])

    const isRunning = status === 'running'
    const isPaused = status === 'paused'
    const isIdle = status === 'idle'

    const timerProgress = useMemo(() => {
        if (isIdle || remainingSeconds <= 0) {
            return 0
        }

        const total = mode === 'free'
            ? freeDurationSeconds
            : phase === 'work'
                ? pomodoroSettings.workSeconds
                : phase === 'short-break'
                    ? pomodoroSettings.shortBreakSeconds
                    : pomodoroSettings.longBreakSeconds

        if (total <= 0) {
            return 0
        }

        return Math.min(
            100,
            Math.max(0, ((total - remainingSeconds) / total) * 100),
        )
    }, [
        isIdle,
        remainingSeconds,
        mode,
        freeDurationSeconds,
        phase,
        pomodoroSettings,
    ])

    const timerTitle = mode === 'free'
        ? 'Свободный таймер'
        : getPhaseLabel(phase)

    return (
        <div className="focus-page">
            <div className="focus-page-heading">
                <div>
                    <div className="eyebrow">PERSONAL PRODUCTIVITY</div>
                    <h1>Фокус</h1>
                    <p>Управляй временем и сохраняй результаты работы.</p>
                </div>

                <button
                    className="focus-back-button"
                    type="button"
                    onClick={onBack}
                >
                    ← К задачам
                </button>
            </div>

            <div className="focus-layout">
                <section className="focus-main-panel">
                    <div className="focus-mode-switch">
                        <button
                            className={mode === 'free' ? 'selected' : ''}
                            type="button"
                            disabled={!isIdle}
                            onClick={() => {
                                setMode('free')
                                setRemainingSeconds(0)
                                setError('')
                            }}
                        >
                            Свободный таймер
                        </button>

                        <button
                            className={mode === 'pomodoro' ? 'selected' : ''}
                            type="button"
                            disabled={!isIdle}
                            onClick={() => {
                                setMode('pomodoro')
                                setPhase('work')
                                setRemainingSeconds(0)
                                setCompletedCycles(0)
                                setError('')
                            }}
                        >
                            Pomodoro
                        </button>
                    </div>

                    <div className="focus-timer-area">
                        <div className="focus-timer-caption">
                            {timerTitle}
                        </div>

                        <div className="focus-timer">
                            {formatClock(remainingSeconds)}
                        </div>

                        <div className="focus-progress-track">
                            <div
                                className="focus-progress-value"
                                style={{
                                    width: `${timerProgress}%`,
                                }}
                            />
                        </div>

                        {mode === 'pomodoro' && (
                            <div className="focus-cycle-caption">
                                Завершено рабочих циклов: {completedCycles}
                            </div>
                        )}

                        <div className="focus-timer-controls">
                            {isIdle && (
                                <button
                                    className="focus-primary-button"
                                    type="button"
                                    onClick={handleStart}
                                >
                                    Начать
                                </button>
                            )}

                            {isRunning && (
                                <button
                                    className="focus-primary-button"
                                    type="button"
                                    onClick={() => {
                                        void handlePause()
                                    }}
                                >
                                    Пауза
                                </button>
                            )}

                            {isPaused && (
                                <button
                                    className="focus-primary-button"
                                    type="button"
                                    onClick={handleStart}
                                >
                                    Продолжить
                                </button>
                            )}

                            {!isIdle && (
                                <button
                                    className="focus-secondary-button"
                                    type="button"
                                    onClick={() => {
                                        void handleStop()
                                    }}
                                >
                                    Завершить
                                </button>
                            )}
                        </div>

                        {isSaving && (
                            <div className="focus-saving-label">
                                Сохранение рабочей сессии...
                            </div>
                        )}
                    </div>

                    <div className="focus-settings">
                        {mode === 'free' ? (
                            <>
                                <div className="focus-settings-heading">
                                    ДЛИТЕЛЬНОСТЬ
                                </div>

                                <div className="focus-settings-fields">
                                    <label className="focus-setting-input">
                                        <span>Часы</span>
                                        <input
                                            type="number"
                                            min="0"
                                            step="1"
                                            value={freeHours}
                                            disabled={!isIdle}
                                            onChange={(event) => {
                                                setFreeHours(event.target.value)
                                            }}
                                        />
                                    </label>

                                    <label className="focus-setting-input">
                                        <span>Минуты</span>
                                        <input
                                            type="number"
                                            min="0"
                                            max="59"
                                            step="1"
                                            value={freeMinutes}
                                            disabled={!isIdle}
                                            onChange={(event) => {
                                                setFreeMinutes(event.target.value)
                                            }}
                                        />
                                    </label>
                                </div>

                                <p className="focus-setting-hint">
                                    Можно установить таймер на несколько часов.
                                </p>
                            </>
                        ) : (
                            <>
                                <div className="focus-settings-heading">
                                    НАСТРОЙКИ POMODORO
                                </div>

                                <div className="focus-settings-fields pomodoro-settings-fields">
                                    <label className="focus-setting-input">
                                        <span>Работа, мин</span>
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={workMinutes}
                                            disabled={!isIdle}
                                            onChange={(event) => {
                                                setWorkMinutes(event.target.value)
                                            }}
                                        />
                                    </label>

                                    <label className="focus-setting-input">
                                        <span>Короткий перерыв</span>
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={shortBreakMinutes}
                                            disabled={!isIdle}
                                            onChange={(event) => {
                                                setShortBreakMinutes(event.target.value)
                                            }}
                                        />
                                    </label>

                                    <label className="focus-setting-input">
                                        <span>Длинный перерыв</span>
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={longBreakMinutes}
                                            disabled={!isIdle}
                                            onChange={(event) => {
                                                setLongBreakMinutes(event.target.value)
                                            }}
                                        />
                                    </label>

                                    <label className="focus-setting-input">
                                        <span>Циклов до длинного</span>
                                        <input
                                            type="number"
                                            min="1"
                                            step="1"
                                            value={cyclesBeforeLongBreak}
                                            disabled={!isIdle}
                                            onChange={(event) => {
                                                setCyclesBeforeLongBreak(event.target.value)
                                            }}
                                        />
                                    </label>
                                </div>

                                <p className="focus-setting-hint">
                                    После заданного числа рабочих интервалов начнётся длинный перерыв.
                                </p>
                            </>
                        )}
                    </div>
                </section>

                <aside className="focus-side-panel">
                    <section className="focus-task-panel">
                        <div className="focus-panel-heading">
                            <span>ТЕКУЩАЯ ЗАДАЧА</span>
                        </div>

                        <select
                            value={selectedTaskId}
                            disabled={!isIdle}
                            onChange={(event) => {
                                setSelectedTaskId(event.target.value)
                            }}
                        >
                            <option value="">Без привязки к задаче</option>

                            {tasks
                                .filter((task) =>
                                    task.status !== 'completed' ||
                                    task.id === selectedTaskId,
                                )
                                .map((task) => (
                                    <option
                                        key={task.id}
                                        value={task.id}
                                    >
                                        {task.title}
                                    </option>
                                ))}
                        </select>

                        {selectedTask && (
                            <div className="focus-selected-task">
                                <strong>{selectedTask.title}</strong>

                                {selectedTask.estimatedDurationSeconds !== null && (
                                    <span>
                                        План: {formatDuration(
                                            selectedTask.estimatedDurationSeconds,
                                        )}
                                    </span>
                                )}
                            </div>
                        )}

                        <div className="focus-task-total">
                            <span>ЗАПИСАНО ВРЕМЕНИ</span>
                            <strong>
                                {formatDuration(selectedTaskTotalSeconds)}
                            </strong>
                        </div>
                    </section>

                    <section className="focus-history-panel">
                        <div className="focus-panel-heading">
                            <span>ПОСЛЕДНИЕ СЕССИИ</span>
                        </div>

                        {isLoadingSessions ? (
                            <p className="focus-history-empty">
                                Загрузка истории...
                            </p>
                        ) : selectedTaskSessions.length === 0 ? (
                            <p className="focus-history-empty">
                                Пока нет сохранённых рабочих сессий.
                            </p>
                        ) : (
                            <div className="focus-session-list">
                                {selectedTaskSessions
                                    .slice(0, 5)
                                    .map((session) => (
                                        <div
                                            className="focus-session-item"
                                            key={session.id}
                                        >
                                            <div>
                                                <strong>
                                                    {formatDuration(session.durationSeconds)}
                                                </strong>
                                                <span>
                                                    {new Intl.DateTimeFormat(
                                                        'ru-RU',
                                                        {
                                                            day: 'numeric',
                                                            month: 'short',
                                                            hour: '2-digit',
                                                            minute: '2-digit',
                                                        },
                                                    ).format(new Date(session.startedAt))}
                                                </span>
                                            </div>

                                            <span className="focus-session-indicator" />
                                        </div>
                                    ))}
                            </div>
                        )}
                    </section>
                </aside>
            </div>

            {error && (
                <div className="error-message focus-error">
                    {error}
                </div>
            )}
        </div>
    )
}

export default FocusPage