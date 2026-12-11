import axios from 'axios';

export function apiError(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const message = (err.response?.data as { message?: string } | undefined)?.message;
    if (message) return message;
    if (!err.response) return 'Cannot reach the server. Check that it is running.';
  }
  return 'Something went wrong. Try again.';
}