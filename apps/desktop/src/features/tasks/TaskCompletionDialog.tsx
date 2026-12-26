import type { TaskDTO } from '../../electron'

import './TaskCompletionDialog.css'

interface TaskCompletionDialogProps {
    taskTitle: string
    incompleteTasks: TaskDTO[]
    isProcessing: boolean
    error: string
    onCancel: () => void
    onConfirm: () => void
}

function TaskCompletionDialog({
    taskTitle,
    incompleteTasks,
    isProcessing,
    error,
    onCancel,
    onConfirm,
}: TaskCompletionDialogProps) {
    return (
        <div className="task-completion-overlay">
            <section
                className="task-completion-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="task-completion-title"
            >
                <div className="task-completion-eyebrow">
                    CONFIRM COMPLETION
                </div>

                <h2 id="task-completion-title">
                    Завершить всю задачу?
                </h2>

                <p className="task-completion-description">
                    У задачи «{taskTitle}» осталось незавершённых
                    подзадач: <strong>{incompleteTasks.length}</strong>.
                </p>

                <p className="task-completion-question">
                    Ты уже выполнил эти подзадачи и основную задачу,
                    но не отметил их в приложении?
                </p>

                <div className="task-completion-list-heading">
                    НЕЗАВЕРШЁННЫЕ ПОДЗАДАЧИ
                </div>

                <div className="task-completion-list">
                    {incompleteTasks.map((task) => (
                        <div
                            className="task-completion-item"
                            key={task.id}
                        >
                            <span className="task-completion-item-icon">
                                ○
                            </span>

                            <span>{task.title}</span>
                        </div>
                    ))}
                </div>

                <p className="task-completion-note">
                    При подтверждении основная задача и все перечисленные
                    подзадачи будут отмечены как завершённые.
                </p>

                {error && (
                    <div className="task-completion-error">
                        {error}
                    </div>
                )}

                <div className="task-completion-actions">
                    <button
                        className="task-completion-cancel"
                        type="button"
                        disabled={isProcessing}
                        onClick={onCancel}
                    >
                        Вернуться
                    </button>

                    <button
                        className="task-completion-confirm"
                        type="button"
                        disabled={isProcessing}
                        onClick={onConfirm}
                    >
                        {isProcessing
                            ? 'Завершение...'
                            : 'Да, завершить всё'}
                    </button>
                </div>
            </section>
        </div>
    )
}

export default TaskCompletionDialog