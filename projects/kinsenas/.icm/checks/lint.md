fail: exit code 1

# Check run

- Command: `npm run lint`
- Folder: `projects/kinsenas/src`
- Started: 2026-12-12T06:12:49Z
- Exit code: 1

## Output (last 80 lines)

```text
Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\screens.tsx:78:19
  76 | function useHydrated() {
  77 |   const [hydrated, setHydrated] = useState(false);
> 78 |   useEffect(() => setHydrated(true), []);
     |                   ^^^^^^^^^^^ Avoid calling setState() directly within an effect
  79 |   return hydrated;
  80 | }
  81 |                                                                                                                                                                             react-hooks/set-state-in-effect
  1109:5   error  Error: Calling setState synchronously within an effect can trigger cascading renders

Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\screens.tsx:1109:5
  1107 |     const reason = query.get("auth_error") ?? hash.get("error_code") ?? hash.get("error");
  1108 |     if (!reason) return;
> 1109 |     setMessage(
       |     ^^^^^^^^^^ Avoid calling setState() directly within an effect
  1110 |       /expired|otp/i.test(reason)
  1111 |         ? "That confirmation link expired. Enter your email and resend it."
  1112 |         : "That link didn't work. Enter your email and resend it.",  react-hooks/set-state-in-effect

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\shell.tsx
  65:19  error  Error: Calling setState synchronously within an effect can trigger cascading renders

Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\shell.tsx:65:19
  63 |   const [actionsOpen, setActionsOpen] = useState(false);
  64 |   const fabRef = useRef<HTMLButtonElement>(null);
> 65 |   useEffect(() => setHydrated(true), []);
     |                   ^^^^^^^^^^^ Avoid calling setState() directly within an effect
  66 |   const live = hydrated && workspace.mode !== "loading";
  67 |   const accounts = live && workspace.data ? activeAccounts(workspace.data.accounts) : [];
  68 |   const canTransfer = accounts.length >= 2;  react-hooks/set-state-in-effect

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\workspace.tsx
  183:3   error  Error: Cannot access refs during render

React refs are values that are not needed for rendering. Refs should only be accessed outside of render, such as in event handlers or effects. Accessing a ref value (the `current` property) during render can cause your component not to update as expected (https://react.dev/reference/react/useRef).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\workspace.tsx:183:3
  181 |   const [dialog, setDialog] = useState<DialogRequest | null>(null);
  182 |   const dataRef = useRef<WorkspaceData | null>(null);
> 183 |   dataRef.current = data;
      |   ^^^^^^^^^^^^^^^ Cannot update ref during render
  184 |
  185 |   const applyData = useCallback((next: WorkspaceData) => {
  186 |     dataRef.current = next;                                                                                                                                                                                                                                                                                                                                                                                                                                           react-hooks/refs
  206:55  error  Error: Calling setState synchronously within an effect can trigger cascading renders

Effects are intended to synchronize state between React and external systems such as manually updating the DOM, state management libraries, or other platform APIs. In general, the body of an effect should do one or both of the following:
* Update external systems with the latest state from React.
* Subscribe for updates from some external system, calling setState in a callback function when external state changes.

Calling setState synchronously within an effect body causes cascading renders that can hurt performance, and is not recommended. (https://react.dev/learn/you-might-not-need-an-effect).

C:\Users\edric\Documents\GitHub\agency-workspace\dev-team-workspace\projects\kinsenas\src\components\workspace.tsx:206:55
  204 |   useEffect(() => {
  205 |     const storedPeriod = sessionStorage.getItem(PERIOD_KEY);
> 206 |     if (storedPeriod && isValidISODate(storedPeriod)) setPeriodStartState(storedPeriod);
      |                                                       ^^^^^^^^^^^^^^^^^^^ Avoid calling setState() directly within an effect
  207 |     let cancel = false;
  208 |     async function boot() {
  209 |       try {  react-hooks/set-state-in-effect

✖ 7 problems (7 errors, 0 warnings)
```
