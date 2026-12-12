fail: exit code 1

# Check run

- Command: `npm run lint`
- Folder: `projects/kinsenas/src`
- Started: 2026-12-12T06:49:58Z
- Exit code: 1

## Output (last 80 lines)

```text
Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\screens.tsx:81:19
  79 | function useHydrated() {
  80 |   const [hydrated, setHydrated] = useState(false);
> 81 |   useEffect(() => setHydrated(true), []);
     |                   ^^^^^^^^^^^ Avoid calling setState() directly within an effect
  82 |   return hydrated;
  83 | }
  84 |                                                                                                                                                                             react-hooks/set-state-in-effect
  1152:5   error  Error: Calling setState synchronously within an effect can trigger cascading renders

Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\screens.tsx:1152:5
  1150 |     const reason = query.get("auth_error") ?? hash.get("error_code") ?? hash.get("error");
  1151 |     if (!reason) return;
> 1152 |     setMessage(
       |     ^^^^^^^^^^ Avoid calling setState() directly within an effect
  1153 |       /expired|otp/i.test(reason)
  1154 |         ? "That confirmation link expired. Enter your email and resend it."
  1155 |         : "That link didn't work. Enter your email and resend it.",  react-hooks/set-state-in-effect

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\shell.tsx
  68:19  error  Error: Calling setState synchronously within an effect can trigger cascading renders

Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\shell.tsx:68:19
  66 |   const [actionsOpen, setActionsOpen] = useState(false);
  67 |   const fabRef = useRef<HTMLButtonElement>(null);
> 68 |   useEffect(() => setHydrated(true), []);
     |                   ^^^^^^^^^^^ Avoid calling setState() directly within an effect
  69 |   const live = hydrated && workspace.mode !== "loading";
  70 |   const accounts = live && workspace.data ? activeAccounts(workspace.data.accounts) : [];
  71 |   const canTransfer = accounts.length >= 2;  react-hooks/set-state-in-effect

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\workspace.tsx
  189:3   error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\workspace.tsx:189:3
  187 |   const [dialog, setDialog] = useState<DialogRequest | null>(null);
  188 |   const dataRef = useRef<WorkspaceData | null>(null);
> 189 |   dataRef.current = data;
      |   ^^^^^^^^^^^^^^^ Cannot update ref during render
  190 |
  191 |   const applyData = useCallback((next: WorkspaceData) => {
  192 |     dataRef.current = next;                                                                                                                                                                                                                                                                                                                                                                                                                                           react-hooks/refs
  212:55  error  Error: Calling setState synchronously within an effect can trigger cascading renders

Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\workspace.tsx:212:55
  210 |   useEffect(() => {
  211 |     const storedPeriod = sessionStorage.getItem(PERIOD_KEY);
> 212 |     if (storedPeriod && isValidISODate(storedPeriod)) setPeriodStartState(storedPeriod);
      |                                                       ^^^^^^^^^^^^^^^^^^^ Avoid calling setState() directly within an effect
  213 |     let cancel = false;
  214 |     async function boot() {
  215 |       try {  react-hooks/set-state-in-effect

✖ 7 problems (7 errors, 0 warnings)
```
