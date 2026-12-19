import type { FocusSession } from "../../domain/entities/focus-session.js";
import type { FocusSessionRepository } from "../ports/focus-session-repository.js";

export class ListFocusSessions {
    constructor(
        private readonly focusSessionRepository: FocusSessionRepository
    ) { }

    async execute(): Promise<readonly FocusSession[]> {
        return this.focusSessionRepository.findAll();
    }
}
