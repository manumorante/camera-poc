/** A failure whose message can be shown to the user, with its HTTP status. */
export class AnalysisError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.status = status;
  }
}
