const pipelineScreens = (() => {
  const folder = document.documentElement.hasAttribute('data-local-pipelines')
    ? 'pipelines/' : 'assets/pipelines/';
  return [
    ['hourly','Hourly status','Freshness monitoring','I monitored hourly refreshes to spot datasets that fell behind schedule.'],
    ['dependencies','Dependencies','Upstream tracing','I traced delayed reports back to the upstream jobs that supplied their data.'],
    ['daily','Daily runtime','Delay analysis','I compared daily run times to investigate unusual delays in reporting.'],
    ['flows','Workflow list','Job scheduling','I reviewed job schedules and adjusted them to reduce recurring delays.'],
    ['feeder','Feeder runs','Ingestion checks','I checked successive ingestion runs to see when new data became available.']
  ].map(([key,title,detail,description]) => ({
    title, detail, description, source: 'MAQ Software · Pipeline monitoring', src: folder + key + '.jpg'
  }));
})();
