"use client";

import { useEffect } from "react";

/*
 * Run any form without the mouse: Enter goes to the next box and saves from the last one,
 * and the up and down arrows move between boxes. A "form" here is a dialog, a <form>, or
 * anything marked data-keys (the POS).
 */
const FIELDS =
  "input:not([type=hidden],[type=file],[type=checkbox],[type=radio],[disabled]), textarea, [data-key-stop]";
const SAVE = "[data-save], .ant-modal-footer .ant-btn-primary, button[type=submit]";

function onKey(event: KeyboardEvent) {
  const { key, target } = event;
  if (!["Enter", "ArrowUp", "ArrowDown"].includes(key)) return;
  if (event.isComposing || event.shiftKey || event.ctrlKey || event.metaKey || event.altKey) return;
  if (!(target instanceof HTMLElement)) return;
  const scope = target.closest(".ant-modal") ?? target.closest("[data-keys], form");
  if (!scope) return;
  const fields = [...scope.querySelectorAll<HTMLElement>(FIELDS)].filter((f) => f.offsetParent);
  const at = fields.indexOf(target);
  if (at < 0) {
    // A dialog that has just opened: the down arrow steps into it.
    if (key === "ArrowDown" && target.matches(".ant-modal, .ant-modal *:not(button)")) {
      event.preventDefault();
      fields[0]?.focus();
    }
    return;
  }

  // "all": the box handles these keys itself. "enter": only Enter.
  const own = target.dataset.own;
  if (own === "all" || (own === "enter" && key === "Enter")) return;
  // An open list uses these keys. A suggestion box highlights a row by itself, so there Enter
  // takes the suggestion only after the arrows were used; otherwise what was typed stays.
  if (target.getAttribute("aria-expanded") === "true") {
    if (!target.closest(".ant-select-auto-complete")) return;
    if (key !== "Enter") target.dataset.picked = "";
    if (key !== "Enter" || target.dataset.picked !== undefined) return;
  }
  const select = target.closest(".ant-select:not(.ant-select-auto-complete)");
  if (select && key === "ArrowDown") return; // opens the list
  if (key !== "Enter" && target.matches("textarea, [type=date]")) return; // arrows edit these
  if (key === "Enter" && target.matches("button")) return; // Enter presses it

  event.preventDefault();
  event.stopPropagation(); // so a number box does not count up, nor a form submit early
  const next = fields[at + (key === "ArrowUp" ? -1 : 1)];
  if (key === "Enter" && (!next || target.dataset.enterSave !== undefined)) {
    scope.querySelector<HTMLElement>(SAVE)?.click();
  } else if (next) {
    next.focus();
    if (next instanceof HTMLInputElement && next.type !== "date") next.select();
  }
}

/** Typing again undoes an earlier choice made with the arrows. */
const forget = (event: Event) => delete (event.target as HTMLElement).dataset.picked;

export function KeyboardNav() {
  useEffect(() => {
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("input", forget, true);
    window.addEventListener("focusout", forget, true);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("input", forget, true);
      window.removeEventListener("focusout", forget, true);
    };
  }, []);
  return null;
}
