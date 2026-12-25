// Copyright (C) 2026 Tiago Matias and contributors
// SPDX-License-Identifier: GPL-3.0-or-later
// The pieces to build with, by group: [key, element, attributes].

// The names are in lang/: group.track, piece.track.straight.
export const PALETTE = [
  [
    'track',
    [
      ['track.straight', 'tk', { type: 'straight' }],
      ['track.curve', 'tk', { type: 'curve' }],
      ['track.bufferStop', 'tk', { type: 'buffer' }],
      ['track.oneWay', 'tk', { type: 'dir' }],
      ['track.connector', 'tk', { type: 'connector' }],
      ['track.trackNumber', 'tk', { type: 'tracknr', tknr: '1' }],
      ['track.curvedLinkLeft', 'tk', { type: 'concurveleft' }],
      ['track.curvedLinkRight', 'tk', { type: 'concurveright' }],
    ],
  ],
  [
    'turnouts',
    [
      ['turnouts.left', 'sw', { type: 'left' }],
      ['turnouts.right', 'sw', { type: 'right' }],
      ['turnouts.threeWay', 'sw', { type: 'threeway' }],
      ['turnouts.y', 'sw', { type: 'twoway' }],
      ['turnouts.decoupler', 'sw', { type: 'decoupler' }],
    ],
  ],
  [
    'crossings',
    [
      ['crossings.left', 'sw', { type: 'crossing', dir: 'true', rectcrossing: 'false' }],
      ['crossings.right', 'sw', { type: 'crossing', dir: 'false', rectcrossing: 'false' }],
      ['crossings.doubleSlipLeft', 'sw', { type: 'dcrossing', dir: 'true' }],
      ['crossings.doubleSlipRight', 'sw', { type: 'dcrossing', dir: 'false' }],
      ['crossings.singleSlipLeftUpper', 'sw', { type: 'dcrossing', dir: 'true', subtype: 'subright' }],
      ['crossings.singleSlipLeftLower', 'sw', { type: 'dcrossing', dir: 'true', subtype: 'subleft' }],
      ['crossings.singleSlipRightUpper', 'sw', { type: 'dcrossing', dir: 'false', subtype: 'subright' }],
      ['crossings.singleSlipRightLower', 'sw', { type: 'dcrossing', dir: 'false', subtype: 'subleft' }],
      ['crossings.centre', 'sw', { type: 'ccrossing' }],
      ['crossings.degrees90', 'sw', { type: 'crossing', rectcrossing: 'true' }],
    ],
  ],
  [
    'blocksAndSensors',
    [
      ['blocksAndSensors.block', 'bk', {}],
      ['blocksAndSensors.smallBlock', 'bk', { smallsymbol: 'true' }],
      ['blocksAndSensors.sensor', 'fb', {}],
      ['blocksAndSensors.curvedSensor', 'fb', { curve: 'true' }],
      ['blocksAndSensors.sensorNoTrack', 'fb', { accnr: '4' }],
      ['blocksAndSensors.sensorSymbol6', 'fb', { accnr: '6' }],
      ['blocksAndSensors.stagingBlock', 'sb', {}],
      ['blocksAndSensors.smallStagingBlock', 'sb', { smallsymbol: 'true' }],
      ['blocksAndSensors.text', 'tx', { text: 'Text', cx: '3', cy: '1' }],
    ],
  ],
  [
    'signals',
    [
      ['signals.main', 'sg', { type: 'light', signal: 'main' }],
      ['signals.mainTwoLights', 'sg', { type: 'light', signal: 'main', aspects: '2' }],
      ['signals.distant', 'sg', { type: 'light', signal: 'distant' }],
      ['signals.shunting', 'sg', { type: 'light', signal: 'shunting' }],
      ['signals.blockState', 'sg', { type: 'light', signal: 'blockstate' }],
      ['signals.semaphore', 'sg', { type: 'semaphore', signal: 'main' }],
      ['signals.semaphoreTwoPositions', 'sg', { type: 'semaphore', signal: 'main', aspects: '2' }],
      ['signals.semaphoreDistant', 'sg', { type: 'semaphore', signal: 'distant' }],
      ['signals.semaphoreShunting', 'sg', { type: 'semaphore', signal: 'shunting' }],
    ],
    true,
  ],
  [
    'road',
    [
      ['road.straight', 'tk', { type: 'straight', road: 'true' }],
      ['road.curve', 'tk', { type: 'curve', road: 'true' }],
      ['road.oneWay', 'tk', { type: 'dir', road: 'true' }],
      ['road.left', 'sw', { type: 'left', road: 'true' }],
      ['road.right', 'sw', { type: 'right', road: 'true' }],
      ['road.threeWay', 'sw', { type: 'threeway', road: 'true' }],
      ['road.y', 'sw', { type: 'twoway', road: 'true' }],
      ['road.crossroads', 'sw', { type: 'crossing', rectcrossing: 'true', road: 'true' }],
      ['road.diagonal', 'sw', { type: 'ccrossing', road: 'true' }],
      ['road.sensor', 'fb', { road: 'true' }],
      ['road.curvedSensor', 'fb', { curve: 'true', road: 'true' }],
      ['road.signal', 'sg', { type: 'light', signal: 'main', road: 'true' }],
      ['road.dwarfSignal', 'sg', { type: 'light', signal: 'main', road: 'true', dwarf: 'true' }],
      ['road.block', 'bk', { road: 'true' }],
      ['road.smallBlock', 'bk', { smallsymbol: 'true', road: 'true' }],
    ],
    true,
  ],
  [
    'levelCrossings',
    [
      ['levelCrossings.plain', 'sw', { type: 'accessory', accnr: '10' }],
      ['levelCrossings.oneBarrier', 'sw', { type: 'accessory', accnr: '11' }],
      ['levelCrossings.twoBarriers', 'sw', { type: 'accessory', accnr: '12' }],
    ],
    true,
  ],
  [
    'buildings',
    [
      ['buildings.size4x2', 'sw', { type: 'accessory', accnr: '51' }],
      ['buildings.size4x1', 'sw', { type: 'accessory', accnr: '52' }],
      ['buildings.size2x2', 'sw', { type: 'accessory', accnr: '53' }],
      ['buildings.size1x1', 'sw', { type: 'accessory', accnr: '55' }],
      ['buildings.factory', 'sw', { type: 'accessory', accnr: '54' }],
      ['buildings.shedOneTrack', 'sw', { type: 'accessory', accnr: '41' }],
      ['buildings.shedTwoTracks', 'sw', { type: 'accessory', accnr: '40' }],
    ],
    true,
  ],
  [
    'outputs',
    [
      ['outputs.button', 'co', { svgtype: '0' }],
      ['outputs.roundButton', 'co', { svgtype: '1' }],
      ['outputs.onTrack', 'co', { svgtype: '4' }],
      ['outputs.trackLight', 'co', { svgtype: '5' }],
      ['outputs.play', 'co', { svgtype: '7' }],
      ['outputs.camera', 'co', { svgtype: '8' }],
    ],
    true,
  ],
  [
    'yards',
    [
      ['yards.turntable', 'tt', {}],
      ['yards.traverser', 'tt', { traverser: 'true' }],
      ['yards.selectionTable', 'seltab', {}],
      ['yards.decoder', 'dec', { show: 'true' }],
    ],
    true,
  ],
];
