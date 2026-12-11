// Read the same local execution stream as `convex logs --jsonl`. Do not retain
// function arguments, results, identities or log messages in the artifact.
export function observeExecutions(origin, key) {
  const { fetch, AbortController, AbortSignal } = globalThis;
  const stop = new AbortController();
  const entries = new Map();
  let failure;
  async function read(cursor, signal) {
    const response = await fetch(
      `${origin}/api/stream_function_logs?cursor=${cursor}`,
      {
        headers: { Authorization: `Convex ${key}` },
        redirect: "error",
        signal,
      },
    );
    if (!response.ok)
      throw Error(`Local execution log HTTP ${response.status}`);
    const body = await response.json();
    for (const e of body.entries) {
      const key = `${e.requestId}:${e.executionId}`;
      if (e.kind !== "Completion" || entries.has(key)) continue;
      const u = e.usageStats ?? {};
      entries.set(key, {
        path: e.identifier.replace(/\.js:/, ":"),
        requestId: e.requestId,
        caller: e.caller,
        timestampMs: e.timestamp * 1000,
        rootQuery: e.udfType === "Query" && !e.parentExecutionId,
        rootMutation: e.udfType === "Mutation" && !e.parentExecutionId,
        cached: e.cachedResult,
        error: !!e.error,
        documents: u.databaseReadDocuments ?? null,
        readBytes: u.databaseReadBytes ?? null,
        ioReadBytes: u.databaseIoReadBytes ?? null,
        ioWriteBytes: u.databaseIoWriteBytes ?? null,
        textQueryBytes: u.textIndexQueryBytes ?? null,
        textWriteQueryBytes: u.textIndexWriteQueryBytes ?? null,
        egressBytes: u.networkEgressBytes ?? null,
        returnBytes: e.returnBytes ?? null,
        written: u.databaseWriteDocuments ?? null,
        indexRowsWritten: u.databaseWriteIndexRows ?? null,
        executionMs: e.executionTime * 1000,
      });
    }
    return body.newCursor;
  }
  const running = (async () => {
    let cursor = 0;
    while (!stop.signal.aborted) cursor = await read(cursor, stop.signal);
  })().catch((err) => {
    if (!stop.signal.aborted) failure = err.message;
  });
  return async (cases, natural, markers, writeCases = []) => {
    try {
      await read(0, AbortSignal.timeout(5000));
    } catch (err) {
      failure = err.message;
    }
    stop.abort();
    await running;
    const all = [...entries.values()];
    const measuredWrites = writeCases.map(({ label, path, id }) => {
      const matches = all.filter(
        (e) =>
          e.requestId === id && e.path === path && e.rootMutation && !e.error,
      );
      const fields = [
        "documents",
        "readBytes",
        "ioReadBytes",
        "ioWriteBytes",
        "written",
        "indexRowsWritten",
        "textWriteQueryBytes",
      ];
      return {
        label,
        path,
        metrics:
          matches.length === 1
            ? Object.fromEntries(fields.map((k) => [k, matches[0][k]]))
            : null,
      };
    });
    const correlated = cases.map(({ path, size, ids }) => ({
      path,
      size,
      samples: ids.map((id) => {
        const match = all.filter(
          (e) =>
            e.requestId === id && e.path === path && e.rootQuery && !e.error,
        );
        if (match.length !== 1) return null;
        const e = match[0];
        return Object.fromEntries(
          [
            "cached",
            "documents",
            "readBytes",
            "ioReadBytes",
            "ioWriteBytes",
            "textQueryBytes",
            "egressBytes",
            "returnBytes",
            "executionMs",
          ].map((k) => [k, e[k]]),
        );
      }),
    }));
    const mutations = {};
    for (const e of all.filter(
      (e) => e.path.startsWith("catalog:") && !e.error,
    )) {
      const k = `${e.path} (${e.caller})`;
      const m = (mutations[k] ??= {
        calls: 0,
        maxDocuments: 0,
        maxWrites: 0,
        readBytes: 0,
        ioReadBytes: 0,
        ioWriteBytes: 0,
        indexRowsWritten: 0,
        textWriteQueryBytes: 0,
      });
      m.calls++;
      m.maxDocuments =
        m.maxDocuments === null || e.documents === null
          ? null
          : Math.max(m.maxDocuments, e.documents);
      m.maxWrites =
        m.maxWrites === null || e.written === null
          ? null
          : Math.max(m.maxWrites, e.written);
      for (const field of [
        "readBytes",
        "ioReadBytes",
        "ioWriteBytes",
        "indexRowsWritten",
        "textWriteQueryBytes",
      ])
        m[field] =
          m[field] === null || e[field] === null ? null : m[field] + e[field];
    }
    // Use log-clock boundaries on both ends. A job's completionTime and its
    // execution log timestamp do not describe the same event.
    const boundary = (id) =>
      all.find(
        (e) =>
          e.requestId === id &&
          e.path === "health:ping" &&
          e.rootQuery &&
          !e.error,
      )?.timestampMs;
    const start = boundary(markers.start),
      end = boundary(markers.end);
    const workers =
      start < end
        ? all.filter(
            (e) =>
              e.path === "catalog:syncCategory" &&
              e.caller === "Scheduler" &&
              !e.error &&
              e.timestampMs >= start &&
              e.timestampMs <= end,
          )
        : [];
    const naturalWorkers = {
      count: workers.length,
      matchesLedger:
        workers.length > 0 && workers.length === natural?.scheduledBatches,
    };
    for (const k of [
      "documents",
      "readBytes",
      "ioReadBytes",
      "ioWriteBytes",
      "indexRowsWritten",
      "textWriteQueryBytes",
    ])
      naturalWorkers[k] =
        workers.length && workers.every((e) => Number.isFinite(e[k]))
          ? workers.reduce((s, e) => s + e[k], 0)
          : null;
    return {
      failure: failure ?? null,
      correlated,
      mutations,
      naturalWorkers,
      ...(writeCases.length && { measuredWrites }),
    };
  };
}
