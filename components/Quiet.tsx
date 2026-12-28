"use client";
import { Component, type ReactNode } from "react";

/** Around a 3D view. If its code does not arrive or fails, the view is left out and the words, and the still picture behind it, stay on the page. */
export class Quiet extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}
