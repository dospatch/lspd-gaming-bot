const { Client, GatewayIntentBits, REST, Routes, SlashCommandBuilder, EmbedBuilder, ChannelType, PermissionFlagsBits } = require('discord.js');
const express = require('express');
const token = process.env.DISCORD_TOKEN, clientId = process.env.CLIENT_ID, guildId = process.env.GUILD_ID, suggestionsChannelId = process.env.SUGGESTIONS_CHANNEL_ID;
if (!token || !clientId) { console.error('Missing DISCORD_TOKEN or CLIENT_ID'); process.exit(1); }

const commands = [
 new SlashCommandBuilder().setName('lspd-help').setDescription('Show LSPD Gaming bot commands'),
 new SlashCommandBuilder().setName('lspd-about').setDescription('Learn about LSPD Gaming'),
 new SlashCommandBuilder().setName('mod-guide').setDescription('Show a basic moderator guide'),
 new SlashCommandBuilder().setName('lspdfr-support').setDescription('Show a basic LSPDFR installation and troubleshooting guide'),
 new SlashCommandBuilder().setName('patrol-ideas').setDescription('Get roleplay patrol scenario ideas'),
 new SlashCommandBuilder().setName('radio-codes').setDescription('Show a basic roleplay radio 10-code reference'),
 new SlashCommandBuilder().setName('equipment-checklist').setDescription('Show a basic LSPDFR patrol equipment checklist'),
 new SlashCommandBuilder().setName('patrol-callout').setDescription('Generate a random LSPDFR patrol callout idea'),
 new SlashCommandBuilder().setName('suggest').setDescription('Submit a community suggestion').addStringOption(o=>o.setName('idea').setDescription('Your suggestion').setRequired(true).setMaxLength(1000)),
 new SlashCommandBuilder().setName('lspd-setup').setDescription('Create the LSPD Gaming server layout (keeps existing channels and roles)').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('lspd-welcome-setup').setDescription('Create welcome and rules channels and post starter panels').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('lspd-staff-setup').setDescription('Create staff roles and private staff channels').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('lspd-audit').setDescription('Safely check for duplicate LSPD roles, categories, and channels').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('lspd-cleanup-fivem').setDescription('Remove the FiveM chat channel from this server').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
].map(c=>c.toJSON());

const client = new Client({intents:[GatewayIntentBits.Guilds]});
client.once('ready',async()=>{
 console.log('Logged in as '+client.user.tag);
 const rest=new REST({version:'10'}).setToken(token);
 try { if(guildId) { await rest.put(Routes.applicationGuildCommands(clientId,guildId),{body:commands}); console.log('Guild commands registered'); }
 else { await rest.put(Routes.applicationCommands(clientId),{body:commands}); console.log('Global commands registered; they may take a little time to appear'); } }
 catch(e){console.error('Command registration failed:',e);}
});

const roleSpecs = [
 {name:'LSPD | Chief of Police',color:0x172554,hoist:true},
 {name:'LSPD | Command Staff',color:0x1d4ed8,hoist:true},
 {name:'LSPD | Supervisor',color:0x2563eb,hoist:true},
 {name:'LSPD | Officer',color:0x3b82f6,hoist:true},
 {name:'LSPD | Recruit',color:0x60a5fa,hoist:true},
 {name:'LSPD | Dispatcher',color:0x0f766e,hoist:true},
 {name:'LSPD | Community Member',color:0x64748b,hoist:false}
];
const layout = [
 {category:'🚔 LSPD INFORMATION',channels:[['welcome','Welcome and server introduction'],['rules','Community rules'],['announcements','Official community announcements'],['server-info','Server information and links']]},
 {category:'💬 COMMUNITY',channels:[['general-chat','Community conversations'],['introductions','Introduce yourself'],['media-and-clips','Share gaming clips and screenshots'],['suggestions','Community ideas and suggestions']]},
 {category:'🚓 PATROL & ROLEPLAY',channels:[['patrol-chat','Patrol planning and discussion'],['lspdfr-support','LSPDFR help and support'],['mod-releases','Share mods and releases']]},
 {category:'🛡️ STAFF WORKSHOP',staff:true,channels:[['staff-chat','Private staff discussion'],['staff-logs','Staff notes and logs'],['staff-meetings','Staff planning and meetings']]}
];

async function ensureRole(guild,spec){
 let role=guild.roles.cache.find(r=>r.name===spec.name);
 if(!role) role=await guild.roles.create({name:spec.name,color:spec.color,hoist:spec.hoist,reason:'LSPD Gaming setup'});
 return role;
}
async function ensureCategory(guild,name,staffRoles){
 let category=guild.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&c.name===name);
 const overwrites=staffRoles?[
  {id:guild.id,deny:[PermissionFlagsBits.ViewChannel]},
  ...staffRoles.map(r=>({id:r.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory]}))
 ]:undefined;
 if(!category) category=await guild.channels.create({name,type:ChannelType.GuildCategory,permissionOverwrites:overwrites,reason:'LSPD Gaming setup'});
 else if(staffRoles){
  // Reconcile only the intended staff access entries; preserve other category permissions.
  await category.permissionOverwrites.edit(guild.id,{ViewChannel:false},{reason:'Keep LSPD staff category private'});
  for(const role of staffRoles) await category.permissionOverwrites.edit(role.id,{ViewChannel:true,SendMessages:true,ReadMessageHistory:true},{reason:'Grant LSPD staff access'});
 }
 return category;
}
async function ensureTextChannel(guild,name,category,topic){
 let ch=guild.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.name===name);
 if(!ch) ch=await guild.channels.create({name,type:ChannelType.GuildText,parent:category.id,topic,reason:'LSPD Gaming setup'});
 else if(category&&ch.parentId!==category.id) await ch.setParent(category.id,{lockPermissions:!!category.permissionOverwrites.cache.has(guild.id),reason:'Organize LSPD Gaming channels'});
 // Staff channels inherit the category's access controls so a stale channel override cannot expose them.
 if(category?.name==='🛡️ STAFF WORKSHOP'&&ch.parentId===category.id) await ch.lockPermissions().catch(()=>null);
 return ch;
}
async function ensureStarterPanels(guild, suppliedChannels={}){
 const welcome=suppliedChannels.welcome||guild.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.name==='welcome');
 const rules=suppliedChannels.rules||guild.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.name==='rules');
 const postOrUpdate=async(channel,title,embed)=>{
  if(!channel)return;
  const recent=await channel.messages.fetch({limit:30}).catch(()=>null);
  const existing=recent?.find(m=>m.author.id===client.user.id&&m.embeds.some(e=>e.title===title));
  if(existing) await existing.edit({embeds:[embed]});
  else await channel.send({embeds:[embed]});
 };
 await postOrUpdate(welcome,'🚔 Welcome to LSPD Gaming',new EmbedBuilder().setColor(0x1f4e79).setTitle('🚔 Welcome to LSPD Gaming').setDescription('Welcome to **LSPD Gaming** — your home for LSPDFR, GTA V Single-Player Police Roleplay, and all things law enforcement gaming!\n\nWhether you are a seasoned patrol officer or just starting your journey into LSPDFR, we are glad to have you here. Connect with fellow gamers, share patrol experiences, screenshots, clips, mods, and immersive gameplay.\n\n🚨 **WHAT YOU CAN DO HERE**\n• Meet fellow officers and introduce yourself.\n• Share patrol experiences, screenshots, and gameplay clips.\n• Discover and discuss LSPDFR mods, plugins, and setups.\n• Get help with GTA V, LSPDFR, and mod troubleshooting.\n• Showcase traffic stops, pursuits, and calls.\n• Connect with the community and help it grow.\n\n📋 **BEFORE YOU HIT THE STREETS**\nPlease read the server rules and keep things friendly, respectful, and on topic.\n\nYour next patrol starts here. Lights on, radio ready, and stay safe out there!').setFooter({text:'🚔 Serve. Protect. Patrol. Welcome to the force!'}));
 await postOrUpdate(rules,'📋 LSPD Gaming Community Rules',new EmbedBuilder().setColor(0x1f4e79).setTitle('📋 LSPD Gaming Community Rules').setDescription('1. Treat every member with respect.\n2. No harassment, hate speech, or personal attacks.\n3. Keep content appropriate for the community.\n4. No spam or unsolicited advertising.\n5. Follow Discord Terms and Community Guidelines.\n6. Use the correct channels and keep topics relevant.\n7. Listen to staff and report concerns privately.\n8. Do not share private information.\n9. Keep LSPDFR/GTA V single-player content on topic.\n\nBy participating, you agree to follow these rules.'));
}
async function runBaseSetup(guild){
 let madeRoles=0,madeCategories=0,madeChannels=0;
 const roles=[];
 for(const spec of roleSpecs){const before=guild.roles.cache.some(r=>r.name===spec.name);const role=await ensureRole(guild,spec);if(!before)madeRoles++;if(spec.name!=='LSPD | Community Member')roles.push(role);}
 for(const group of layout){
  const before=guild.channels.cache.some(c=>c.type===ChannelType.GuildCategory&&c.name===group.category);
  const cat=await ensureCategory(guild,group.category,group.staff?roles:null);if(!before)madeCategories++;
  for(const [name,topic] of group.channels){const beforeCh=guild.channels.cache.some(c=>c.type===ChannelType.GuildText&&c.name===name);await ensureTextChannel(guild,name,cat,topic);if(!beforeCh)madeChannels++;}
 }
 return {madeRoles,madeCategories,madeChannels};
}

client.on('interactionCreate',async i=>{
 if(!i.isChatInputCommand())return;
 if(i.commandName==='lspd-help')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚔 LSPD Gaming Bot Help').setDescription('/lspd-about — Community information\n/mod-guide — Moderator guidance\n/lspdfr-support — LSPDFR install and troubleshooting guide\n/patrol-ideas — Roleplay scenarios\n/radio-codes — Radio code reference\n/equipment-checklist — Patrol pre-check list\n/patrol-callout — Generate a random callout idea\n/suggest — Submit an idea\n/lspd-setup — Create the full server layout\n/lspd-welcome-setup — Set up welcome and rules panels\n/lspd-staff-setup — Create staff roles and private areas').setFooter({text:'Serve. Protect. Patrol.'})]});
 if(i.commandName==='lspd-about')return i.reply({embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚔 LSPD Gaming').setDescription('A community for LSPDFR, GTA V single-player law-enforcement roleplay, patrol stories, mods, and gaming.\n\n**Serve. Protect. Patrol.**')]});
 if(i.commandName==='mod-guide')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🛡️ Moderator Quick Guide').setDescription('• Stay calm, fair, and respectful.\n• Review context before action.\n• Warn before escalating when appropriate.\n• Document significant moderation actions.\n• Keep staff discussions confidential.\n• Escalate serious concerns to leadership.')]});
 if(i.commandName==='lspdfr-support')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🧰 LSPDFR Install & Troubleshooting Guide').setDescription('**Safe install order (GTA V Story Mode):**\n1. Confirm GTA V launches cleanly in Story Mode.\n2. Back up the GTA V game folder before modding.\n3. Install/update Script Hook V and the required game-version files.\n4. Install RAGE Plugin Hook (RPH) and LSPDFR using their current official instructions.\n5. Add plugins one at a time, checking each one before adding the next.\n\n**If the game crashes or LSPDFR fails to load:**\n• Check whether a GTA V update made your game/mod versions incompatible.\n• Review the latest RPH and LSPDFR logs for the first reported error.\n• Temporarily move recently added plugins out of the plugins folder to isolate conflicts.\n• Verify required dependencies and plugin versions.\n• Avoid running multiple game-folder copies with mismatched mod files.\n\nUse official LSPDFR/RAGE Plugin Hook documentation and back up files before changes.')]});
 if(i.commandName==='radio-codes')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('📻 Roleplay Radio Codes').setDescription('**Commonly used (agency codes vary):**\n• 10-4 — Acknowledged\n• 10-7 — Out of service\n• 10-8 — In service\n• 10-20 — Location\n• 10-23 — Arrived on scene\n• Code 3 — Emergency response (varies by agency)\n\nFor realistic play, follow the radio conventions of your chosen agency/mod setup.')]});
 if(i.commandName==='equipment-checklist')return i.reply({ephemeral:true,embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚓 LSPDFR Patrol Checklist').setDescription('Before patrol:\n☐ Duty uniform and badge\n☐ Service vehicle and lights/siren check\n☐ Radio configured\n☐ Body camera roleplay enabled (if using a mod)\n☐ Backup/dispatch keybinds verified\n☐ Traffic stop and interaction keybinds reviewed\n☐ Game and plugins stable\n\nCustomize this checklist to match your installed mods.')]});
 if(i.commandName==='patrol-callout'){const callouts=['A driver is reported swerving across lanes; locate and assess safely.','A suspicious vehicle is parked near a closed business; investigate and document.','A minor collision blocks an intersection; secure the scene and coordinate traffic.','Dispatch reports a disturbance; arrive, gather information, and de-escalate.','A vehicle fled a traffic stop; request backup and follow your agency roleplay rules.','A stranded motorist needs assistance on the shoulder; provide roadside help.','A shop reports a theft; interview witnesses and search for leads.','A vehicle is reported abandoned; check registration and secure the area.'];const pick=callouts[Math.floor(Math.random()*callouts.length)];return i.reply({embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('📟 Random Patrol Callout').setDescription(pick).setFooter({text:'LSPDFR single-player scenario idea'})]});}

 if(i.commandName==='patrol-ideas'){const ideas=['Routine traffic patrol with realistic stops.','Respond to a reckless driver report and gather details.','Coordinate a multi-unit patrol.','Community safety neighborhood patrol.','Practice dispatch communication and radio traffic.'];return i.reply({embeds:[new EmbedBuilder().setColor(0x1f4e79).setTitle('🚓 Patrol Scenario Ideas').setDescription(ideas.map((x,n)=>(n+1)+'. '+x).join('\n'))]});}
 if(i.commandName==='suggest'){const idea=i.options.getString('idea',true),embed=new EmbedBuilder().setColor(0x1f4e79).setTitle('💡 Community Suggestion').setDescription(idea).addFields({name:'Submitted by',value:String(i.user)}).setTimestamp();
  if(suggestionsChannelId){const ch=await client.channels.fetch(suggestionsChannelId).catch(()=>null);if(ch&&ch.isTextBased()){await ch.send({embeds:[embed]});return i.reply({content:'Suggestion submitted. Thanks!',ephemeral:true});}}
  return i.reply({content:'Suggestion received! Configure SUGGESTIONS_CHANNEL_ID in Render to route it to a channel.\n\n'+idea,ephemeral:true});}
 if(i.commandName==='lspd-audit'){
  if(!i.guild)return i.reply({content:'Use this command inside your LSPD Gaming server.',ephemeral:true});
  if(!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild))return i.reply({content:'You need Manage Server permission to run this audit.',ephemeral:true});
  const countDuplicates=(items,key)=>{const counts=new Map();for(const item of items){const value=key(item);counts.set(value,(counts.get(value)||0)+1);}return [...counts.entries()].filter(([,n])=>n>1).map(([name,n])=>name+' × '+n);};
  const targetCategoryNames=layout.map(x=>x.category),targetChannelNames=layout.flatMap(x=>x.channels.map(c=>c[0])),targetRoleNames=roleSpecs.map(x=>x.name);
  const duplicates={
   categories:countDuplicates(i.guild.channels.cache.filter(c=>c.type===ChannelType.GuildCategory&&targetCategoryNames.includes(c.name)).values(),c=>c.name),
   channels:countDuplicates(i.guild.channels.cache.filter(c=>c.type===ChannelType.GuildText&&targetChannelNames.includes(c.name)).values(),c=>c.name),
   roles:countDuplicates(i.guild.roles.cache.filter(r=>targetRoleNames.includes(r.name)).values(),r=>r.name)
  };
  const embed=new EmbedBuilder().setColor(duplicates.categories.length||duplicates.channels.length||duplicates.roles.length?0xf59e0b:0x16a34a).setTitle('🔎 LSPD Gaming Server Audit').setDescription('Read-only scan completed. No roles, channels, or categories were changed or deleted.').addFields(
   {name:'Duplicate matching categories',value:duplicates.categories.join('\\n')||'None found',inline:false},
   {name:'Duplicate matching channels',value:duplicates.channels.join('\\n')||'None found',inline:false},
   {name:'Duplicate matching roles',value:duplicates.roles.join('\\n')||'None found',inline:false}
  ).setFooter({text:'Review results manually before removing anything.'}).setTimestamp();
  return i.reply({embeds:[embed],ephemeral:true});
 }
 if(i.commandName==='lspd-cleanup-fivem'){
  if(!i.guild)return i.reply({content:'Use this command inside your LSPD Gaming server.',ephemeral:true});
  if(!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild))return i.reply({content:'You need Manage Server permission to run cleanup.',ephemeral:true});
  const oldChannel=i.guild.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.name.toLowerCase()==='fivem-chat');
  if(!oldChannel)return i.reply({content:'No FiveM chat channel was found. Nothing was changed.',ephemeral:true});
  await oldChannel.delete('LSPD Gaming is focused on LSPDFR single-player; FiveM chat removed by server admin.');
  return i.reply({content:'✅ Removed the FiveM chat channel. Other channels and categories were left untouched.',ephemeral:true});
 }
 if(['lspd-setup','lspd-welcome-setup','lspd-staff-setup'].includes(i.commandName)){
  if(!i.guild)return i.reply({content:'Use this command inside your LSPD Gaming server.',ephemeral:true});
  if(!i.memberPermissions?.has(PermissionFlagsBits.ManageGuild))return i.reply({content:'You need Manage Server permission to run setup.',ephemeral:true});
  await i.deferReply({ephemeral:true});
  try{
   let result;
   if(i.commandName==='lspd-staff-setup'){
    let madeRoles=0,madeCategories=0,madeChannels=0;
    const staffSpecs=roleSpecs.slice(0,3),staffRoles=[];
    for(const spec of staffSpecs){const existed=i.guild.roles.cache.some(r=>r.name===spec.name);const role=await ensureRole(i.guild,spec);if(!existed)madeRoles++;staffRoles.push(role);}
    const group=layout.find(x=>x.staff),existedCat=i.guild.channels.cache.some(c=>c.type===ChannelType.GuildCategory&&c.name===group.category);
    const cat=await ensureCategory(i.guild,group.category,staffRoles);if(!existedCat)madeCategories++;
    for(const [name,topic] of group.channels){const existed=i.guild.channels.cache.some(c=>c.type===ChannelType.GuildText&&c.name===name);await ensureTextChannel(i.guild,name,cat,topic);if(!existed)madeChannels++;}
    result={madeRoles,madeCategories,madeChannels};
   } else if(i.commandName==='lspd-welcome-setup'){
    let madeChannels=0;
    const ensureWelcomeChannel=async(name,topic)=>{
     let channel=i.guild.channels.cache.find(c=>c.type===ChannelType.GuildText&&c.name===name);
     if(!channel){
      const infoCategory=i.guild.channels.cache.find(c=>c.type===ChannelType.GuildCategory&&c.name==='🚔 LSPD INFORMATION');
      channel=await i.guild.channels.create({name,type:ChannelType.GuildText,parent:infoCategory?.id,topic,reason:'LSPD Gaming welcome and rules setup'});
      madeChannels++;
     }
     return channel;
    };
    const welcome=await ensureWelcomeChannel('welcome','Welcome and server introduction');
    const rules=await ensureWelcomeChannel('rules','Community rules');
    await ensureStarterPanels(i.guild,{welcome,rules});
    result={madeRoles:0,madeCategories:0,madeChannels};
   } else {
    result=await runBaseSetup(i.guild);
    await ensureStarterPanels(i.guild);
   }
   return i.editReply('✅ LSPD setup finished without deleting anything.\n**New roles:** '+result.madeRoles+'\n**New categories:** '+result.madeCategories+'\n**New channels:** '+result.madeChannels+'\nExisting matching items were kept.');
  }catch(e){console.error('Setup command failed:',e);return i.editReply('⚠️ Setup stopped due to a permissions or Discord API issue. Check that the bot has Manage Roles and Manage Channels, and that its role is above the roles it should manage.');}
 }
});

const app=express();app.get('/',(_req,res)=>res.send('LSPD Gaming Discord bot is running.'));
app.get('/health',(_req,res)=>res.status(client.isReady()?200:503).json({status:client.isReady()?'ok':'starting',botReady:client.isReady()}));
const port=process.env.PORT||10000;app.listen(port,'0.0.0.0',()=>console.log('Health server listening on '+port));
client.login(token).catch(e=>{console.error('Discord login failed:',e);process.exit(1);});
