mkdir -p /tmp/bundle && cp src/puppet/{dragonPuppet,frost,ember,puppetMath,camera}.js /tmp/bundle/
printf "export { createPuppet } from './dragonPuppet.js';\nexport { FROST } from './frost.js';\nexport { EMBER } from './ember.js';\nexport { dragonCamera } from './camera.js';\n" > /tmp/bundle/entry.js
sed -i "s#from './puppetMath'#from './puppetMath.js'#" /tmp/bundle/*.js && node_modules/.bin/rollup /tmp/bundle/entry.js --format iife --name Puppet --file "F:/Software Builds/math-facts/tools/dragon-morph/work/ember-puppet/page/engine.js" --silent
cp -r public/ember "F:/Software Builds/math-facts/tools/dragon-morph/work/ember-puppet/page/" && cp src/assets/art/cave-ember-pool.webp "F:/Software Builds/math-facts/tools/dragon-morph/work/ember-puppet/page/cave.webp"
