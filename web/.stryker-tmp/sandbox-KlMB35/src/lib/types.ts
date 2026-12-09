// @ts-nocheck
// The API's JSON shapes (see src/FilmRoom.Api/Contracts.cs).
export type Role = "coach" | "athlete";
export interface Me { memberId: number; teamId: number; role: Role }
export interface Game { id: number; opponent: string; playedOn: string; durationMs: number; fpsNumerator: number; fpsDenominator: number; videoUrl: string | null }
export interface Clip { id: number; gameId: number; title: string; startMs: number; endMs: number; startFrame: number; endFrame: number; frameCount: number; tags: string[] }
export interface Playlist { id: number; name: string; clips: Clip[]; totalMs: number }
