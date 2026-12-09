// @ts-nocheck
import { act, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { clip } from "../test/server";
import { a11yViolations } from "../test/axe";
import { ClipPlayer } from "./ClipPlayer";

const c = clip(10, 1, "Red zone stop", 10_000, 20_500);
const setup = () => {
  const view = render(<ClipPlayer clip={c} videoUrl="/video/1.mp4" />);
  const video = view.container.querySelector("video")!;
  const at = (seconds: number) => act(() => { video.currentTime = seconds; fireEvent(video, new Event("timeupdate")); });
  return { ...view, video, at };
};

describe("ClipPlayer", () => {
  it("opens on the clip's first frame, paused", () => {
    const { video } = setup();
    expect(video.currentTime).toBe(10);
    expect(video.paused).toBe(true);
    expect(screen.getByRole("button", { name: "Play Red zone stop" })).toBeVisible();
  });

  it("gives the video a name a screen reader can announce", () => {
    const { video } = setup();
    expect(video).toHaveAccessibleName("Red zone stop, 0:10.500");
  });

  it("plays and pauses from the keyboard alone", async () => {
    const user = userEvent.setup();
    const { video } = setup();
    await user.tab();
    expect(screen.getByRole("button", { name: "Play Red zone stop" })).toHaveFocus();
    await user.keyboard("{Enter}");
    expect(video.paused).toBe(false);
    expect(screen.getByRole("button", { name: "Pause Red zone stop" })).toHaveFocus();
    await user.keyboard(" ");
    expect(video.paused).toBe(true);
  });

  it("stops on the clip's last frame instead of running into the next play", async () => {
    const user = userEvent.setup();
    const { video, at } = setup();
    await user.click(screen.getByRole("button", { name: /play/i }));
    at(15);
    expect(video.paused).toBe(false);
    at(20.6);
    expect(video.paused).toBe(true);
    expect(video.currentTime).toBe(20.5);
  });

  it("replays from the top when Play is pressed at the end", async () => {
    const user = userEvent.setup();
    const { video, at } = setup();
    await user.click(screen.getByRole("button", { name: /play/i }));
    at(20.6);
    await user.click(screen.getByRole("button", { name: /play/i }));
    expect(video.currentTime).toBe(10);
    expect(video.paused).toBe(false);
  });

  it("shows the position inside the clip, and the slider seeks within it", () => {
    const { video, at } = setup();
    at(13.2);
    const slider = screen.getByRole("slider", { name: "Position in clip" });
    expect(slider).toHaveAttribute("aria-valuetext", "0:03.200 of 0:10.500");
    fireEvent.change(slider, { target: { value: "7000" } });
    expect(video.currentTime).toBe(17);
  });

  it("follows the element: a refused play() never leaves the button saying Pause", async () => {
    const user = userEvent.setup();
    const { video } = setup();
    video.play = () => Promise.reject(new DOMException("blocked", "NotAllowedError"));
    await user.click(screen.getByRole("button", { name: /play/i }));
    expect(screen.getByRole("button", { name: "Play Red zone stop" })).toBeVisible();
    expect(await screen.findByRole("alert")).toHaveTextContent("Playback was blocked");
  });

  it("explains a video that can't load", () => {
    const { video } = setup();
    fireEvent(video, new Event("error"));
    expect(screen.getByRole("alert")).toHaveTextContent("can't be played");
  });

  it("has no WCAG 2.1 A or AA violations", async () => {
    const { container } = setup();
    expect(await a11yViolations(container)).toEqual([]);
  });
});
