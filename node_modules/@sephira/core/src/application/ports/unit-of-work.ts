export interface UnitOfWork {
  execute<T>(
    operation: () => Promise<T>
  ): Promise<T>;
}
