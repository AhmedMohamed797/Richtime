const quotaUnitBytes = 2 ** 30;
const visits = [1000, 5000, 10000, 25000];
const search = "products:searchByName";
const journey = [
  ["categories:listPublic", 1],
  ["settings:getPublic", 1],
  ["products:listLatest", 1, 20],
  ["products:listByCategory", 0.75, 20],
  ["products:listOffers", 0.25, 20],
  ["categories:getBySlug", 0.75],
  ["products:getBySlug", 1.5],
  ["products:listRelated", 1.5],
  [search, 0.25, 20],
  ["products:getByIds", 0.1],
];

// An unknown component makes the subtotal unknown, never implicitly zero.
const valid = (n) => Number.isFinite(n) && n >= 0;
const sum = (...ns) =>
  ns.every(valid) ? ns.reduce((total, n) => total + n, 0) : null;
const scale = (n, factor) => (valid(n) && valid(factor) ? n * factor : null);
const io = (row) => sum(row?.ioReadBytes, row?.ioWriteBytes);

export function estimateTraffic({
  dataset,
  queries,
  executions,
  synchronization,
}) {
  let searchIndexBytes = null;
  const querySamples = queries?.samples ?? [];
  const endpoints = journey.map(([path, callsPerVisit, size = null]) => {
    const matches = (r) => r.path === path && (r.size ?? null) === size;
    const dto = querySamples.find(matches);
    const miss = executions?.correlated
      ?.find(matches)
      ?.samples.find((r) => r?.cached === false);
    const actual = io(miss);
    if (path === search && valid(miss?.textQueryBytes))
      searchIndexBytes = miss.textQueryBytes;
    const proxy = dto?.estimated?.documentJsonBytes;
    return {
      path,
      size,
      callsPerVisit,
      sampleLabel: dto?.label ?? null,
      databaseIoBytes:
        actual > 0 ? actual : valid(proxy) && proxy > 0 ? proxy : null,
      databaseIoSource:
        actual > 0
          ? "uncached local execution"
          : valid(proxy) && proxy > 0
            ? "candidate document JSON proxy"
            : "unavailable",
      dtoBytes: valid(dto?.dtoBytes) ? dto.dtoBytes : null,
    };
  });
  const perVisit = (field) =>
    sum(...endpoints.map((e) => scale(e[field], e.callsPerVisit)));
  const publicCalls = sum(...endpoints.map((e) => e.callsPerVisit));
  const publicIo = perVisit("databaseIoBytes");
  const publicDto = perVisit("dtoBytes");
  const searches = endpoints.find((e) => e.path === search).callsPerVisit;

  const perfumes = dataset?.categories?.find((c) => c.slug === "perfumes");
  const ledger = synchronization?.naturalActivation?.scheduledBatches;
  const measuredBatches = Number.isInteger(ledger) && ledger > 0;
  const batches = measuredBatches
    ? ledger
    : valid(perfumes?.products)
      ? Math.ceil(perfumes.products / 16) + 1
      : null;
  const product = dataset?.jsonBytes?.mean;
  const category = querySamples.find((s) => s.path === "categories:getBySlug")
    ?.estimated?.categoryJsonBytes;
  const workerProxy = sum(
    scale(product, sum(perfumes?.products, perfumes?.visible)),
    scale(category, scale(batches, 2)),
  );
  const natural = executions?.naturalWorkers;
  const verified =
    natural?.matchesLedger === true &&
    natural.count === ledger &&
    measuredBatches;

  function operation(path, calls, proxyMonthly) {
    const worker = path === "catalog:syncCategory";
    const groups = Object.entries(executions?.mutations ?? {}).filter(
      ([key, g]) => key.startsWith(`${path} (`) && g.calls > 0,
    );
    const preferred = groups.filter(([key]) =>
      (worker ? /schedul/i : /http/i).test(key),
    );
    const selected = worker || preferred.length ? preferred : groups;
    const sources = [];
    if (worker && verified)
      sources.push([
        "twice ledger-matched natural activation",
        [{ ...natural, calls: ledger }],
      ]);
    if (selected.length)
      sources.push([
        `scaled local group: ${selected.map(([key]) => key).join(", ")}`,
        selected.map(([, g]) => g),
      ]);
    function project(metric) {
      for (const [source, rows] of sources) {
        const samples = sum(...rows.map((r) => r.calls));
        const total = sum(...rows.map(metric));
        if (samples > 0 && total > 0 && valid(calls))
          return { source, samples, monthly: total * (calls / samples) };
      }
      return null;
    }
    const observed = project(io);
    const writes = project((r) => r.textWriteQueryBytes);
    return {
      path,
      calls,
      observedCalls: observed?.samples ?? 0,
      databaseIoBytes: observed?.monthly ?? proxyMonthly,
      databaseIoSource:
        observed?.source ??
        (valid(proxyMonthly) ? "fixture document proxy" : "unavailable"),
      // Category metadata is not in the product search index; worker writes are counted separately.
      searchWriteQueryGB:
        path === "catalog:saveCategory"
          ? 0
          : scale(writes?.monthly, 1 / quotaUnitBytes),
    };
  }
  const operations = [
    operation(
      "catalog:saveProduct",
      100,
      scale(sum(scale(product, 2), category), 100),
    ),
    operation("catalog:saveCategory", 2, scale(category, 4)),
    operation("catalog:syncCategory", scale(batches, 2), scale(workerProxy, 2)),
  ];
  const adminCalls = sum(...operations.map((o) => o.calls));
  const adminIo = sum(...operations.map((o) => o.databaseIoBytes));
  const adminSearch = sum(...operations.map((o) => o.searchWriteQueryGB));
  const indexGB =
    searchIndexBytes > 0 ? searchIndexBytes / quotaUnitBytes : 0.5;
  return {
    freeTeamMonthly: {
      calls: 1_000_000,
      databaseIoBytes: quotaUnitBytes,
      dataEgressBytes: quotaUnitBytes,
      searchQueryGB: 3000,
    },
    endpoints,
    publicPerVisit: {
      calls: publicCalls,
      uncachedDatabaseIoBytes: publicIo,
      dtoEgressProxyBytes: publicDto,
      searches,
    },
    search: {
      observedIndexBytesPerSearch: searchIndexBytes,
      modeledQueryGBPerSearch: indexGB,
      source:
        searchIndexBytes > 0
          ? "positive uncached local text-index query bytes"
          : "sensitivity only: one index at the entire 0.5 GB Free search-storage allowance; actual index size unknown",
    },
    adminMonthly: {
      operations,
      batchesPerToggle: batches,
      batchSource: measuredBatches
        ? "one natural activation ledger; applied to both directions"
        : "assume full 16-row batches plus one terminal page; byte limit or retries can add workers",
      calls: adminCalls,
      databaseIoBytes: adminIo,
      searchWriteQueryGB: adminSearch,
    },
    monthly: visits.map((v) => ({
      visits: v,
      publicCalls: v * publicCalls,
      callsIncludingAdmin: sum(v * publicCalls, adminCalls),
      databaseIoBytes0PctCacheIncludingAdmin: sum(scale(publicIo, v), adminIo),
      databaseIoBytes50PctCacheIncludingAdmin: sum(
        scale(publicIo, v / 2),
        adminIo,
      ),
      publicDtoEgressProxyBytes: scale(publicDto, v),
      publicSearchQueryGB: v * searches * indexGB,
      searchQueryGBIncludingAdmin: sum(v * searches * indexGB, adminSearch),
    })),
    assumptions: [
      "Illustrative weighted visits, not observed traffic. Each endpoint uses one representative input, paginated listings use the first 20-item page. No retries, reactive updates, images, unrelated team usage or admin browsing included.",
      "The 50% case halves only public Database I/O for every endpoint; calls, DTO delivery, search invocations and admin work are unchanged. No production cache rate is inferred.",
      "Public DTOs are decoded UTF-8 JSON, not billed egress; excludes HTTP framing, compression, admin acknowledgments and Cloudinary. Never add DTO bytes to Database I/O.",
      "A missing or zero uncached I/O counter for a populated case uses candidate document JSON, excluding index/lookahead costs. The paired comparison rejects proxy inputs. The provider's displayed DB I/O GB is 1 GiB (2^30 B); decimal GB is 10^9 B. A search counts its full index, not just matching documents.",
      "If mutation I/O is unavailable, model a product edit as one mean product read and rewrite plus one category read; each toggle reads/rewrites one category, workers scan all perfumes, rewrite visible products and read/rewrite a category per batch. These document proxies exclude index, scheduler and retry overhead.",
      "Search-write projection is null if local product-write counters are unavailable or zero/nonrepresentative. Public search remains a separate subtotal; a local counter is not a hosted invoice.",
    ],
  };
}
