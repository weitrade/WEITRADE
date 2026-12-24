// Clerk localization resource for Kiswahili. Keep the provider interpolation tokens intact.
export const swKE = {
  locale: "sw-KE",
  actionBlocked: {
    subtitle: "Kwa sababu ya usalama wako, mahitaji haya hauwezi kutolewa.",
    title: "Hatukuweza kufikia maombi hii",
    traceIdLabel: "Maoni ya",
  },
  apiKeys: {
    action__add: "Kuongeza nyenzo mpya",
    action__search: "Maelezo ya Key",
    copySecret: {
      formButtonPrimary__copyAndClose: "Mkutano & karibu",
      formHint: "Kwa sababu ya usalama, hatutaki kuangalia tena baadaye.",
      formTitle: 'Kuandika kwa ajili yako "{{name}}"Kwa nyenzo ya moto sasa',
    },
    createdAndExpirationStatus__expiresOn:
      "kuumbwa {{ createdDate | shortDate('en-US') }} • Kuacha {{ expiresDate | longDate('en-US') }}",
    createdAndExpirationStatus__never:
      "kuumbwa {{ createdDate | shortDate('en-US') }} • Hakuna wakati wa kuacha",
    detailsTitle__emptyRow: "Hakuna nyenzo za API zilizotolewa",
    formButtonPrimary__add: "Kuunda Nyongeza",
    formFieldCaption__expiration__expiresOn: "Utaratibu {{ date }}",
    formFieldCaption__expiration__never: "Hatua hii haipaswi kufikia",
    formFieldOption__expiration__180d: "Siku 180 ya",
    formFieldOption__expiration__1d: "1 siku",
    formFieldOption__expiration__1y: "1 mwaka",
    formFieldOption__expiration__30d: "siku 30",
    formFieldOption__expiration__60d: "siku 60",
    formFieldOption__expiration__7d: "Siku saba",
    formFieldOption__expiration__90d: "siku ya 90",
    formFieldOption__expiration__never: "Hakuna wakati",
    formHint:
      "Kuweka jina ili kuunda nyenzo mpya. Unaweza kurejesha wakati wowote.",
    formTitle: "Kuongeza nyenzo mpya ya API",
    lastUsed__days: "{{days}}D kwa muda mrefu",
    lastUsed__hours: "{{hours}}H kwa muda",
    lastUsed__minutes: "{{minutes}}M kwa muda",
    lastUsed__months: "{{months}}Mnamo wa",
    lastUsed__seconds: "{{seconds}}Siku ya",
    lastUsed__years: "{{years}}na kwa muda",
    menuAction__revoke: "Kuanzisha nyenzo",
    revokeConfirmation: {
      confirmationText: "Mwisho wa",
      formButtonPrimary__revoke: "Kuanzisha nyenzo",
      formHint: "Je, unakumbuka kwamba unataka kuondoa kioo hiki cha siri?",
      formTitle: 'Kutoa kwa ajili ya "{{apiKeyName}}“Uchezo wa siri?',
      inputLabel: "“Mchakato” ya kuakiri",
    },
    tableHeader__actions: "Hatua",
    tableHeader__lastUsed: "Ilitumika mara ya mwisho",
    tableHeader__name: "Jina",
  },
  backButton: "Rudi",
  badge__activePlan: "Inatumika",
  badge__banned: "Haki ya",
  badge__canceledEndsAt: "Mwisho wa • Ends {{ date | shortDate('en-US') }}",
  badge__currentPlan: "Mpango wa sasa",
  badge__default: "ya default",
  badge__deprovisioned: "ya kuzuia",
  badge__endsAt: "Mwisho wa {{ date | shortDate('en-US') }}",
  badge__expired: "Mwisho wa",
  badge__freeTrial: "Mahakama ya bure",
  badge__otherImpersonatorDevice: "Mipango ya Impersonal",
  badge__pastDueAt: "Mwisho wa Dw {{ date | shortDate('en-US') }}",
  badge__pastDuePlan: "Mwisho wa Dw",
  badge__primary: "Mtaalamu wa kwanza",
  badge__renewsAt: "Maisha ya {{ date | shortDate('en-US') }}",
  badge__requiresAction: "Inahitaji hatua",
  badge__startsAt: "Mkutano wa {{ date | shortDate('en-US') }}",
  badge__thisDevice: "Kifaa hiki",
  badge__trialEndsAt: "Mwisho wa kesi {{ date | shortDate('en-US') }}",
  badge__unverified: "Utekelezaji",
  badge__upcomingPlan: "Mwisho wa",
  badge__userDevice: "Uwezekano wa mtumiaji",
  badge__you: "Mimi",
  billing: {
    accountCredit: "Mkataba wa Mkataburi",
    addPaymentMethod__label: "Kuongeza njia ya malipo",
    alwaysFree: "Daima ya bure",
    annually: "kwa mwaka",
    availableFeatures: "Maelezo ya kufikia",
    billedAnnually: "Kuanzishwa kila mwaka",
    billedAnnuallyOnly: "Kila mwaka tu ya fedha",
    billedMonthly: "Kazi ya mwezi",
    billedMonthlyOnly: "Kila mwezi tu ya kuajiri",
    cancelFreeTrial: "Kutoa Mahakama ya Hifadhi ya Huru",
    cancelFreeTrialAccessUntil:
      "Uamuzi wako utaendelea kuwa na uamuzi mpaka {{ date | longDate('en-US') }}Baada ya hayo, utakuwa kupoteza upatikanaji wa vipengele vya kujaribu.",
    cancelFreeTrialTitle:
      "Kutoa kesi ya bure kwa ajili ya {{plan}} Mipango ya?",
    cancelSubscription: "Kutoa mkataba wa",
    cancelSubscriptionAccessUntil:
      "Unaweza kuendelea kutumia '{{plan}}“Kwa maana mpaka {{ date | longDate('en-US') }}Baada ya hayo, hawana upatikanaji tena.",
    cancelSubscriptionNoCharge:
      "Hakuna makosa ya kuingia kwa ajili ya kuandika hii.",
    cancelSubscriptionPastDue:
      "Usajili wako utafufuka mara moja na utapata ufikiaji wa vipengele vyote vya mpango. itakuwa na maswali ya kulipa kiasi iliyopita kulipwa kwa ajili ya usajili wako wa pili.",
    cancelSubscriptionTitle: "Kutoa {{plan}} Maandamano ya?",
    cannotSubscribeMonthly:
      "Unaweza kuingiza mpango huu kwa kulipa mwezi. Ili kuingilia mpango huu, unahitaji kuchagua kulipa kila mwaka.",
    cannotSubscribeUnrecoverable:
      "Unaweza kuandika kwa mpango huu. usajili wako wa sasa ni gharama kubwa kuliko mpango huu",
    checkout: {
      addPromoCode: "Kuongeza code ya promo",
      applyPromoCode: "Kutoa",
      description__paymentSuccessful: "Utaratibu wako ulikuwa mafanikio.",
      description__subscriptionSuccessful:
        "Kila kitu cha kuingia yako mpya ni ya kuingia.",
      discount: "Tuzo ya",
      downgradeNotice:
        "Utahifadhi msimamo wako wa sasa na vipengele wake mpaka mwisho wa sikukuu ya malipo, kisha utachukua kwenye msimamamo huu.",
      emailForm: {
        subtitle:
          "Kabla ya kufikia uamuzi wako wa kununua, unahitaji kuongeza anwani ya barua pepe ambapo mapato yatakwenda.",
        title: "Kuongeza anwani ya barua pepe",
      },
      lineItems: {
        title__freeTrialEndsAt: "Mahakama ya mwisho ya",
        title__paymentMethod: "Njia ya malipo",
        title__statementId: "Maelezo ya ID",
        title__subscriptionBegins: "Ufafanuzi unaanza",
        title__totalPaid: "Kila ya kulipwa",
      },
      pastDueNotice: "Ujumbe wako wa zamani ulikuwa wa zamani, bila malipo.",
      perMonth: "kwa mwezi",
      promoCodePlaceholder: "Kuingia kwa code ya promo",
      removePromoCode: "Kupunguza code ya promo",
      title: "Utafiti wa",
      title__paymentSuccessful: "Utaratibu ulikuwa mafanikio!",
      title__subscriptionSuccessful: "Mafanikio ya!",
      title__trialSuccess: "Mahakama ya kwanza ilifanyika kwa mafanikio!",
      totalDueAfterTrial: "Kuanzia baada ya kesi ya mwisho ya {{days}} Siku ya",
      totalDuePerPeriod: "Kila siku ya kufikia",
    },
    credit: "Mkataba wa",
    creditRemainder: "Kodi kwa ajili ya wastani wa msimamo wako wa sasa.",
    defaultFreePlanActive: "Kwa sasa, wewe ni kwenye mpango wa bure",
    discountAmount: "{{amount}} Kuanzishwa",
    discountCyclesRemaining: "{{cycles}} {{period}} kuishi",
    discountDuration: "{{amount}} Kuanzisha kwanza {{cycles}} {{period}}",
    free: "Bure",
    getStarted: "kuanza kwa",
    highlightedPlanBadge: "Popular ya",
    keepFreeTrial: "Kuanzisha mahakama ya bure",
    keepSubscription: "Kuhifadhi Maombi",
    manage: "Dhibiti",
    manageSubscription: "Dhibiti usajili",
    month: "Mwezi",
    monthAbbreviation: "Mimi",
    monthPerUnit: "Mwezi wa {{unitName}}",
    monthly: "Mabadiliko ya",
    months: "Mnamo",
    pastDue: "Mwisho wa Dw",
    pay: "Kutoa kwa {{amount}}",
    payerCreditRemainder: "Kodi ya akaunti ya kiwango cha fedha.",
    paymentMethod: {
      applePayDescription: {
        annual: "Mipango ya mwaka",
        monthly: "Mipango ya mwezi",
      },
      dev: {
        anyNumbers: "Idadi yoyote ya",
        cardNumber: "Idadi ya kadi",
        cvcZip: "CVC, ZIP",
        developmentMode: "Mabadiliko ya Maendeleo",
        expirationDate: "Tarehe ya kufikia",
        testCardInfo: "Taarifa ya kadi ya mazoezi",
      },
    },
    paymentMethods__label: "Mtaalamu wa Kazi",
    pricingTable: {
      billingCycle: "Mzunguko wa malipo",
      included: "ya pamoja",
      seatCost: {
        additionalSeats:
          "({{additionalTierFeePerBlockAmount}}/{{periodAbbreviation}} kwa ajili ya kuongeza)",
        freeUpToSeats: "Hifadhi ya bure kwa {{endsAfterBlock}} Mkutano",
        includedSeats: "{{includedSeats}} Mkutano wa pamoja",
        perSeat: "{{feePerBlockAmount}}/{{periodAbbreviation}} kwa mstari",
        tooltip: {
          additionalSeatsEach:
            "Miji ya ziada ni {{feePerBlockAmount}}/{{period}} kila mmoja.",
          firstSeatsIncludedInPlan:
            "Kwanza {{endsAfterBlock}} Mkutano huo umekamilika katika mpango.",
          freeForUpToSeats:
            "Hifadhi ya bure kwa up {{endsAfterBlock}} Mkutano wa",
        },
        unlimitedSeats: "Mkutano wa kutokuwa na mipaka",
        upToSeats: "juu ya {{endsAfterBlock}} Mkutano",
      },
    },
    proratedDiscount: "Tuzo ya kupunguza",
    prorationCredit: "Uwekezaji wa Credit",
    reSubscribe: "Usajili wa",
    seatBreakdownIncludedPlural:
      "{{chargeable}} Mkutano wa {{rate}}ya kuishi ({{totalSeats}} ya jumla - {{included}} ya pamoja)",
    seatBreakdownIncludedSingular:
      "1 Mkutano wa {{rate}}ya kuishi ({{totalSeats}} ya jumla - {{included}} ya pamoja)",
    seatBreakdownPlural: "{{chargeable}} Mkutano wa {{rate}}ya MO",
    seatBreakdownSingular: "1 Mkutano wa {{rate}}ya MO",
    seats: "Mkutano",
    seatsWithLimit: "Mkutano wa (up to {{limit}})",
    seeAllFeatures: "Angalia sifa zote za",
    startFreeTrial: "Kuanzisha kesi ya bure",
    startFreeTrial__days: "kuanza {{days}}Siku ya Haki ya Huru",
    subscribe: "Mkataba wa",
    subscriptionDetails: {
      beginsOn: "kuanza kwa",
      currentBillingCycle: "Mzunguko wa sasa wa malipo",
      endsOn: "Mwisho wa",
      firstPaymentAmount: "Kazi ya kwanza ya malipo",
      firstPaymentOn: "Mipango ya kwanza ya",
      nextPaymentAmount: "Utaratibu wa Sura ya Mipango",
      nextPaymentOn: "Mipango ya baadaye ya",
      pastDueAt: "ya zamani kwa sababu ya",
      renewsAt: "Utawala wa",
      subscribedOn: "Mkataba wa",
      title: "Maandamano ya",
      trialEndsOn: "Mahakama ya mwisho ya",
      trialStartedOn: "Mahakama ya kwanza ya",
    },
    subtotal: "Mkataba wa",
    subtotalRenewal: "Kuanzishwa kwa kipindi cha",
    switchPlan: "Kuanzisha kwa mpango huu",
    switchToAnnual: "Kuanzisha kwa kila mwaka",
    switchToAnnualWithAnnualPrice: "Kuanzisha kwa kila mwaka {{price}} / mwaka",
    switchToMonthly: "Kuanzisha kwa mwezi",
    switchToMonthlyWithPrice: "Kuanzisha kwa mwezi {{price}} Mwezi",
    totalDue: "Kila kwa ajili ya",
    totalDuePerPeriod: "Kila kipindi cha",
    totalDueToday: "Kila kwa ajili ya leo",
    viewFeatures: "Kuona vipengele vya",
    viewPayment: "Kuona malipo ya",
    year: "Mwaka",
    yearAbbreviation: "ya YH",
    yearPerUnit: "Mwaka mmoja kwa {{unitName}}",
    years: "miaka",
  },
  configureDirectorySync: {
    attributeMappingStep: {
      columns: {
        clerkAttribute: "Msaada wa mtumiaji",
        directoryAttribute: "Msimamo wa Msimamizi",
      },
      subtitle:
        "Asili ya msimamo wa kawaida ni kabla ya kuagiza. Asili ambayo si yaliyotolewa hapa ni kuondolewa.",
      title: "Utafiti wa atribute",
    },
    configureStep: {
      actionLabel__generateToken: "Kuunda token mpya",
      actionLabel__replaceKey: "Kuanzisha nyenzo za JSON",
      actionLabel__retry: "Jaribu tena",
      actionLabel__uploadKey: "Kuingia kwa JSON Key",
      badge__credentialsConfigured: "Mkataba wa",
      badge__credentialsMissing: "Hakuna muundo wa",
      domainsLabel: "Mikoa ya",
      error__invalidKeyFile:
        "Faili hii si sahihi JSON. Upanda faili muhimu iliyotolewa kutoka Google.",
      error__ssoRequired: {
        subtitle:
          "Simu ya direktori inahitaji uhusiano wa SSO. Kuanzisha na kuangalia uhusiano wako wa SSU kwanza, kisha kurudi hapa ili kuunda uhifadhi.",
        title: "Msimamo wa moja bado haijulikani",
      },
      formFieldHint__subjectEmail: "Msimamizi huu unapaswa kuwa admin ya kazi.",
      formFieldInputPlaceholder__subjectEmail: "admin@yourcompany.com",
      formFieldInputPlaceholder__token: "Kuunda token mpya ili kuonyesha",
      formFieldLabel__endpointUrl: "Ufafanuzi wa endpoint URL",
      formFieldLabel__serviceAccountKey: "Kazi ya akaunti ya huduma",
      formFieldLabel__subjectEmail: "Google Workspace kwa ujumla",
      formFieldLabel__token: "Mchakato wa Token",
      instructions: {
        actionLabel__toggle: "Angalia maelekezo",
        custom: {
          step1:
            "Kuunda SCIM 2.0 ambayo inatoa ushirikiano katika mtoa huduma yako ya kimkakati.",
          step2:
            "Kuweka URL ya mwisho ya SCIM kama URL ya msingi ya ushirikiano.",
          step3:
            "Kuweka ushirikiano kwa kuuthamini na token ya mwenyeji chini.",
          step4:
            "Inawezekana kutoa kwa mtumiaji kuunda, update, na deactivate matukio.",
        },
        entra: {
          step1:
            "Katika kituo cha usimamizi wa Microsoft Entra, ufungua programu za kampuni na kuchagua programu iliyotumika kwa uhusiano wako wa SSO.",
          step2:
            "Katika sehemu ya Connectivity, kuingia URL ya mwisho ya SCIM kama URL ya Mteja na token ya mwenyeji kama Token ya siri, kisha kuchagua Ushirikiano wa Test.",
          step3: "Kuzuia Tumia na kuunda njia ya Tumia kwa Automatic.",
          step4: "Kuweka watumiaji na makundi kwa kutoa, kisha kurudi kutoa.",
        },
        google: {
          step1:
            "Katika Google Cloud console, kujenga mradi na akaunti ya huduma, kisha kujenga JSON key kwa ajili yake na kupakua faili.",
          step2: "Kuwezesha API ya Admin SDK kwa mradi huu.",
          step3:
            "Katika Google Admin console, kufungua Usalama, kisha API inawezesha, kisha Delegation-wide Domain, na kuongeza akaunti ya huduma kwa kutumia ID ya mteja.",
          step4:
            "Kuweka kwenye orodha ya kuandika tu: https://www.googleapis.comya Authadmin.directory.user.readonly Kwa njia ya HTTPSwww.googleapis.comya Authadmin.directory.group.readonly.",
          step5:
            "Kuanza nyenzo ya JSON chini na kuingia barua pepe ya msimamizi wa Google Workspace ili kusoma msimbo kama.",
        },
        okta: {
          step1:
            "Katika Okta Admin Console, kufungua programu iliyotumika kwa uhusiano wako wa SSO.",
          step2:
            "Kuanzisha tab ya Uhifadhi na kuchagua Uhifadhili wa Ushirikiano.",
          step3:
            "Kuanzisha URL ya mwisho ya SCIM na token ya mpangilio yaliyotolewa chini.",
          step4:
            "Kwa kutoa hatua, inawezekana kuimarisha watumiaji wapya, Profile Updates, na Mifano.",
        },
      },
      notice__tokenShownOnce:
        "Token hii inapatikana tu mara moja. kuunda token mpya ikiwa unapata.",
      subtitle:
        "Kuongeza uhakika huu kwa mtoa huduma yako ya uhakikisho ili kuunda Directory Sync",
      title: "Ujenzi wa",
      warning__ssoInactive:
        "Hii SSO uhusiano ni kuagiza lakini bado si ya kutosha. Unaweza kutoa wanachama, lakini wao hawana uwezo wa kuingia mpaka ni ya kutisha.",
    },
    navbar: {
      title: "Utawala wa Msimamo wa Mkutano",
    },
    providers: {
      custom: "Msaada wa SCM",
      entra: "Microsoft kuingia ID",
      google: "Mkutano wa Google",
      okta: "Mkakati wa kazi wa Okta",
    },
    roleMappingStep: {
      actionHint__reorder:
        "Kuendesha kwa ajili ya kurejesha, au kutumia nyenzo ya nyota",
      actionLabel__reorder: "Mipango ya {{group}} Mapato ya",
      alert__missingManageMembersPermission: {
        subtitle:
          "Kuka mtu ambaye anaweza kuongoza wanachama kubadilisha sinhron ya jukumu au mapato ya jumuia ya jengo.",
        title: "Mchezo wa mapato ni kusoma tu",
      },
      columns: {
        directoryGroup: "Mkutano wa Mkutano",
        priority: "Mipango ya priority",
        role: "Mchezo",
      },
      disableDialog: {
        cancelButton: "Ghairi",
        confirmButton: "Mchezo wa Mchango wa Msalaba",
        subtitle:
          "Wanachama watakuwa na nafasi zao za sasa, lakini wanachama wapya hawakuwa na jukumu kutoka kundi la msimamizi wao. mapato yako ni salama, na kurudi jukumu sinhron tena juu ya kurekebisha kwa kila mshiriki, kuandika juu ya mabadiliko yoyote ya jukumu ya manuali.",
        title: "Mchakato wa Mchaka wa Sync",
      },
      empty__noGroups: {
        subtitle:
          "Mkutano wa Push kutoka {{provider}} Nao watakuwa tayari kwa mapato.",
        title: "Hakuna kundi la kuaminika",
      },
      enableDialog: {
        cancelButton: "Ghairi",
        confirmButton: "Inawezekana kuunganisha jukumu",
        subtitle:
          "Maonyesho ya shirika ya wanachama itawasilishwa na maonyesha yaliyoandikwa kwa kundi la makala yao, ikiwa ni pamoja na maanyesho yaliyoagizwa kwa mkono.",
        title: "Kuwezesha sinhron ya jukumu",
      },
      error__loadMappings: "Huwezi kuhamisha mapato ya mkakati",
      everyoneElse: "Kila mtu mwingine",
      formFieldLabel__syncRoles: "Mchezo wa Sync",
      roleOption__unassigned: "Ukiwa na",
      subtitle:
        "Wanachama wanapata nafasi kutoka kwa kundi la direktori ambayo wanachama. Wanachamaji wanachama wa kundi nyingi wanakamilishwa nafasi ya kwanza.",
      title: "Mchezo wa mapato",
    },
    stepper: {
      attributes: "ya atribute",
      configure: "Ujenzi wa",
      roles: "Maonyesho ya",
      test: "Utafiti wa",
    },
    testStep: {
      actionLabel__complete: "Kazi ya",
      actionLabel__syncNow: "Simu ya sasa",
      badge__active: "Inatumika",
      badge__deprovisioned: "ya kuzuia",
      description:
        "Wataalamu huonekana hapa kama mtoa huduma yako ya kimkakati huwa na, shughuli ya hivi karibuni kwanza.",
      description__pull:
        "Kuanzisha sinki ya kuvutia watumiaji sasa, shughuli za hivi karibuni kwanza.",
      empty__noUsersProvisioned: "Hakuna watumiaji wamejengwa kwa sasa.",
      empty__waitingForFirstSync:
        "Tunaendelea kuangalia kwa ajili ya kufikia mwisho wa kwanza ...",
      empty__waitingForFirstUser: "Kwa kuangalia kwa mtumiaji wa kwanza ...",
      error__lastSyncFailed: "Mchakato wa mwisho ulikuwa unakosa",
      error__loadUsers: "Hawakuweza kuhamisha watumiaji waliotolewa",
      error__syncFailed:
        "Hakuna uwezo wa kuanza sinhron. kuangalia uhusiano wako na kujaribu tena.",
      note: "Wateja tu na anwani ya barua pepe kutoka kwa domain iliyopo itakuwa kuendeshwa.",
      noteLabel: "Maelezo ya:",
      subtitle:
        "Kuweka au kurejesha mtumiaji wa mazoezi kutoka {{provider}} kuangalia kwa ajili ya kuaminika.",
      syncRow: {
        neverSynced: "Hakuna kuingizwa kwa",
        title: "Mkutano wa Sync",
      },
      syncStatus__cancelled: "Kazi ya kuondolewa",
      syncStatus__failed: "Hatahivyo",
      syncStatus__running: "Kuendesha",
      syncStatus__succeeded: "Mafanikio ya",
      title: "Utafiti wa kuaminika",
    },
  },
  configureSSO: {
    activate: {
      activateButton: "Kuendesha SSO",
      activeSubtitle:
        "Wale wanaoandikisha kwa {{domain}} unapaswa kutumia mtumiaji wako wa uhakika.",
      activeTitle: "Ushirikiano wa SSO ni wa kutosha",
      doneButton: "Mimi",
      skipButton: "Kuanzisha kwa sasa",
      subtitle:
        "Ushirika wako wa SSO ni tayari. mara moja inafanya, mtu yeyote anayeandikisha na {{domain}} unapaswa kutumia mtumiaji wako wa uhakika.",
      title: "Ushirikiano wa SSO",
    },
    changeProviderDialog: {
      cancelButton: "Ghairi",
      confirmButton: "Mabadiliko ya Msaada",
      subtitle:
        "Kuondoa kwa {{provider}} itakuwa kuondoa {{currentProvider}} Mifano ya ‘{{name}}“Ndiyo kuwa na mahitaji ya kuunda mkopo mpya.",
      title: "Mabadiliko ya Msaada wa {{provider}}",
    },
    configureStep: {
      activeConnectionWarning: {
        dismiss: "Mipango ya",
        title:
          "Usalama mabadiliko yanatumika mara moja na inaweza kuharibu kuingia kwa wanachama wa sasa.",
      },
      attributeMappingTable: {
        badges: {
          optional: "Si lazima",
          required: "Inahitajika",
        },
      },
      oidcCustom: {
        credentialsStep: {
          clientId: {
            label: "ID ya Mteja",
            placeholder: "Kuweka ID ya Mteja hapa.",
          },
          clientSecret: {
            label: "Mteja wa siri",
            placeholder: "Hebu tuangalie siri ya wateja hapa.",
          },
          headerSubtitle: "Kuongeza maombi yako ya uhakika",
          paragraph:
            "Katika maombi ya OIDC ya mtumiaji wako wa kimkakati, kurejea thamani hizi.",
        },
        endpointsStep: {
          discoveryUrl: {
            description:
              "Katika maombi ya OIDC ya mtumiaji wako wa ujuzi, kupata mwisho wa ujazo.",
            label: "Utafiti wa mwisho",
            placeholder: "Utajifunza URL hapa.",
          },
          headerSubtitle:
            "Kuongeza viwango vya mwisho vya mtumiaji wako wa kimya",
          manual: {
            authUrl: {
              label: "Uwezekano wa URL",
              placeholder: "Utajifunza URL hapa.",
            },
            description:
              "Katika maombi ya OIDC ya mtumiaji wako wa kimkakati, kurejea thamani hizi.",
            tokenUrl: {
              label: "Uwanja wa URL",
              placeholder: "Utajifunza URL hapa.",
            },
            userInfoUrl: {
              label: "Ufafanuzi wa mtumiaji URL",
              placeholder: "Utajifunza URL hapa.",
            },
          },
          modes: {
            ariaLabel: "Ufafanuzi wa Endpoint ya OIDC",
            discoveryUrl: "Kuongeza kwa njia ya Discovery Endpoint",
            manual: "Kuweka kwa manually",
          },
        },
        mainHeaderTitle: "Kuweka mtandao wako wa uhakika wa",
        redirectUriStep: {
          claims: {
            description: "Kujiweka ID yako token ina maswali yafuatayo:",
            table: {
              columns: {
                attribute: "Clerk ya atribute",
                claim: "Maelezo ya ID token",
              },
              rows: {
                email: {
                  attribute: "Maelezo ya kwanza",
                },
                firstName: {
                  attribute: "Jina la kwanza",
                },
                lastName: {
                  attribute: "Jina la ukoo",
                },
                subject: {
                  attribute: "ID ya mtumiaji wa nje",
                },
              },
            },
          },
          headerSubtitle:
            "Kuunda programu mpya ya OIDC katika dashboard ya mtumiaji wako wa ujuzi",
          paragraph:
            "Katika dashboard ya mtumiaji wako wa ujuzi, kuunda programu mpya ya OIDC ambayo inasaidia aina ya idadi ya uhamisho ya idara, na kutumia URI ya usindikaji yafuatayo:",
          redirectUri: {
            label: "Uri ya kurekebisha",
          },
        },
      },
      samlCustom: {
        assignUsersStep: {
          headerSubtitle:
            "Kuweka watumiaji au makundi kwa programu yako ya SAML",
          paragraph:
            "Kuweka watumiaji au makundi kwa programu yako kabla ya kuwa na uwezo wa kuingia na SSO.",
        },
        attributeMappingStep: {
          attributeMappingTable: {
            columns: {
              attributeName: "Msimamo wa Atrit",
              userAttribute: "Msaada wa mtumiaji",
            },
            rows: {
              email: {
                attributeName: "Maelezo ya kwanza",
                userAttribute: "Maelezo ya",
              },
              firstName: {
                attributeName: "Jina la kwanza",
                userAttribute: "Kwanza",
              },
              lastName: {
                attributeName: "Jina la ukoo",
                userAttribute: "Jina la mwisho",
              },
            },
          },
          headerSubtitle:
            "Mtumiaji wa mapato anajulikana kutoka kwa mtumiaji wako wa kimkakati kwa maombi yako.",
          paragraph: "Jibu yako ya SAML lazima kuunganisha sifa zifuatazo:",
        },
        createAppStep: {
          createAppInstructions: {
            paragraph:
              "Katika dashboard ya mtumiaji wako wa ujuzi, kuunda programu mpya ya SAML 2.0 na kutumia maelezo ya mtandao ya huduma zifuatazo:",
          },
          headerSubtitle:
            "Kuunda programu mpya ya SAML katika dashboard ya mtumiaji wako wa ujuzi",
          serviceProviderFields: {
            acsUrl: {
              label: "Ushirikiano wa Huduma ya Wateja (ACS) URL",
            },
            spEntityId: {
              label: "ID ya Kiwanda",
            },
          },
        },
        identityProviderMetadataStep: {
          headerSubtitle: "Kuweka data ya mtandao wa mtandao",
          manual: {
            description:
              "Katika maombi yako ya mtumiaji wa kimkakati SAML, kurejesha thamani hizi.",
            issuer: {
              label: "Mwisho",
              placeholder: "Utajifunza URL hapa.",
            },
            signOnUrl: {
              label: "Kuandika kwenye URL",
              placeholder: "Utajifunza URL hapa.",
            },
            signingCertificate: {
              fileUploaded: "Faili ya kuwasilishwa",
              label: "Tarehe ya kuandika",
              removeFile: "Kuondoa faili",
              replaceFile: "Kutoa faili ya",
              uploadFile: "Kuingia faili",
            },
          },
          metadataUrl: {
            description:
              "Katika programu yako ya mtandao wa uhakika SAML, kupata URL ya metadata.",
            label: "Utafiti wa URL",
            placeholder: "Utajifunza URL hapa.",
          },
          modes: {
            ariaLabel: "Ujenzi wa",
            manual: "Kuweka kwa manually",
            metadataUrl: "Kuongeza kwa njia ya metadata",
          },
        },
        mainHeaderTitle: "Kuweka mtandao wako wa uhakika wa",
      },
      samlGoogle: {
        attributeMappingStep: {
          attributeMappingTable: {
            columns: {
              appAttribute: "Msaada wa App",
              googleAttribute: "Google ya kuhusisha",
            },
            rows: {
              email: {
                appAttribute: "Maelezo ya Email",
                googleAttribute: "Maelezo ya kwanza",
              },
              firstName: {
                appAttribute: "Kwanza",
                googleAttribute: "Jina la kwanza",
              },
              lastName: {
                appAttribute: "Jina la mwisho",
                googleAttribute: "Jina la ukoo",
              },
            },
          },
          headerSubtitle:
            "Map ya watumiaji wa Google Workspace kwa programu yako",
          paragraph:
            "Tunaendelea kuangalia kwa jibu yako ya SAML kurejea barua pepe ya mtumiaji, jina la kwanza na jina la mwisho.",
          step1:
            "Katika hali ya <bold>Mchakato wa Google Admin</bold>Kwa hiyo, kupata <bold>ya atribute</bold> Sehemu ya",
          step2:
            "Tumia kwa <bold>Kuongeza mapato</bold> kwa kila asili, na kuingia asili ya Google na App zifuatazo:",
        },
        configureUserAccess: {
          assignUsersInstructions: {
            paragraph1:
              "Mara baada ya kuendeleza muundo katika Google, utawekwa kwenye ukurasa wa maelezo ya programu.",
            paragraph2:
              "Google inaweza kuchukua zaidi ya masaa 24 kuenea mabadiliko haya. uhusiano itakuwa haifai mpaka watakuwa na hatari.",
            step1: "Kuweka wazi <bold>Uwezekano wa Mtumiaji</bold> Sehemu ya",
            step2: "Tumia kwa <bold>kwa ajili ya kila mtu.</bold>",
            step3: "Tumia kwa <bold>Kuokoa</bold>.",
          },
          headerSubtitle: "Kuwezesha programu yako ya Google Workspace SAML",
        },
        createAppStep: {
          createAppInstructions: {
            step1:
              "Kwa upande wa uendeshaji, chini ya <bold>Mipango ya</bold>Mchezo wa <bold>Web na programu za simu.</bold>",
            step2:
              "Tumia kwa <bold>Kuongeza app</bold>Baada ya hapo <bold>Kuongeza app ya saml.</bold>",
            step3: "Kuingia kwa <bold>Msimamo wa App.</bold>",
            step4: "Tumia kwa <bold>kuendelea</bold>.",
            title: "Katika Google Workspace, kujenga programu mpya ya SAML:",
          },
          headerSubtitle:
            "Kuunda programu mpya ya SAML katika Google Workspace",
        },
        identityProviderMetadataStep: {
          headerSubtitle: "Kuongeza data ya maombi yako ya Google Workspace",
          manual: {
            description:
              "Katika programu yako ya Google Workspace, kutafuta thamani hizi.",
            issuer: {
              label: "ID ya Kiwanda",
              placeholder: "Utajifunza URL hapa.",
            },
            signOnUrl: {
              label: "SSO URL",
              placeholder: "Utajifunza URL hapa.",
            },
            signingCertificate: {
              fileUploaded: "Faili ya kuwasilishwa",
              label: "Tarehe ya kuandika",
              removeFile: "Kuondoa faili",
              replaceFile: "Kutoa faili ya",
              uploadFile: "Kuingia faili",
            },
          },
          metadataFile: {
            description:
              "Katika programu yako ya Google Workspace, kupakua metadata ya IdP na kuwasilisha chini.",
            fileUploaded: "Faili ya kuwasilishwa",
            label: "IdP ya Metadata",
            removeFile: "Kuondoa faili",
            replaceFile: "Kutoa faili ya",
            uploadFile: "Kuingia faili",
          },
          modes: {
            ariaLabel: "Ujenzi wa",
            manual: "Kuweka kwa manually",
            metadataFile: "Kuongeza kwa njia ya metadata",
          },
        },
        mainHeaderTitle: "Kuweka Google Workspace",
        serviceProviderStep: {
          headerSubtitle: "Kuweka huduma ya huduma",
          nameIdInstructions: {
            step1:
              "chini ya <bold>jina la ID</bold> Mkutano, kuchagua sehemu ya <bold>jina la ID</bold> Mipango ya kupunguza na kuchagua <bold>Maelezo ya Email</bold>.",
            step2: "Tumia kwa <bold>kuendelea</bold>",
          },
          paragraph:
            "Ili kuunda mtoa huduma yako, unahitaji kuongeza maeneo mawili haya kwenye programu yako ya Google Workspace SAML:",
          serviceProviderFields: {
            acsUrl: {
              label: "ACS URL",
            },
            spEntityId: {
              label: "ID ya Kiwanda",
            },
          },
          title: "Kuweka huduma ya huduma",
        },
      },
      samlMicrosoft: {
        attributeMappingStep: {
          attributeMappingTable: {
            columns: {
              attribute: "ya atribute",
              claimName: "Msimamo wa Kiongozi",
              value: "thamani ya",
            },
            copyClaimName: "Kutoa jina la kukabiliana",
            copyClaimNameCopied: "ya kupiga",
            rows: {
              email: {
                attribute: "Anwani ya barua pepe",
                claimName:
                  "HTTP yaschemas.xmlsoap.org/ws/2005/05/Ujumbe/Ujibu/Utawala wa Barua ya Barua",
                value: "Msaada wa Mtumiaji.mail",
              },
              firstName: {
                attribute: "Jina la kwanza",
                claimName:
                  "HTTP yaschemas.xmlsoap.org/ws/2005/05/Ujumbe/Ujibu/Neno ya Mkataba",
                value: "Msimamo wa mtumiaji",
              },
              lastName: {
                attribute: "Jina la ukoo",
                claimName:
                  "HTTP yaschemas.xmlsoap.org/ws/2005/05/Ujumbe/Ujibu/Majiri ya Mwisho",
                value: "Msimbo wa mtumiaji",
              },
            },
          },
          headerSubtitle:
            "Kuanzisha sifa za Microsoft Entra zinazohusiana na majibu yako ya SAML",
          step1:
            "Kwenye Vifungo <bold>SAML anayeishi kwenye eneo la ishara</bold> ukurasa wa kwanza, tafuta picha hiyo <bold>Sababu na Madai</bold> sehemu.",
          step2: "Tumia kwa <bold>ya Edit.</bold>",
          title: "Jibu yako ya SAML lazima kuunganisha sifa zifuatazo:",
        },
        createAppStep: {
          assignUsersInstructions: {
            step1:
              "Katika hali ya <bold>Kuanza kwa</bold> Mkutano, kuchagua sehemu ya <bold>Kuweka watumiaji na makundi.</bold>",
            step2:
              "Tumia kwa <bold>Kuongeza mtumiaji / kundi.</bold> Utahitaji kurejesha kwenye <bold>Kuongeza ukurasa wa kuagiza.</bold>",
            step3: "Tunaamua kwa <bold>Hakuna uhusiano wa kuchaguliwa.</bold>",
            step4:
              "Tumia kwa <bold>Tumia kwa</bold> katika sehemu ya chini ya ukurasa. itakuwa kurejea kwenye <bold>Kuongeza idadi ya</bold> ya ukurasa.",
            step5: "Tumia kwa <bold>Tume ya</bold>",
            title: "Kuweka watumiaji au makundi yako katika Microsoft",
          },
          createAppInstructions: {
            step1:
              "Kuingia kwenye Microsoft Azure Portal na kwenda <bold>Maombi ya biashara.</bold>",
            step2:
              "Kutoa kwa <bold>Maombi ya mpya.</bold> Utahitaji kurejesha kwenye <bold>Mkutano wa Microsoft Entra Gallery</bold> ya ukurasa.",
            step3: "Tumia kwa <bold>Kuunda maombi yako mwenyewe.</bold>",
            step4: {
              label: "Katika mstari wa kuongezeka kwa:",
              subSteps: {
                appName: "Kuanza jina la maombi yako.",
                create: "Tumia kwa <bold>Kuunda</bold>.",
                nonGallery:
                  "Tumia kwa <bold>Kuunganisha programu yoyote nyingine ambayo huna kupata katika galeri (Hakuna galeri)</bold>.",
              },
            },
            title: "Kuunda maombi ya biashara mpya",
          },
          headerSubtitle:
            "Kuunda programu mpya ya biashara katika Azure Portal yako",
        },
        identityProviderMetadataStep: {
          headerSubtitle: "Kuongeza data ya programu yako ya Microsoft Entra",
          manual: {
            description:
              "Kwenye Vifungo <bold>SAML anayeishi kwenye eneo la ishara</bold> ukurasa wa kwanza, tafuta picha hiyo <bold>Cheti cha SAML</bold> Andika kanuni hizo na uziongeze hapa chini.",
            issuer: {
              label: "Mwisho",
              placeholder: "Utajifunza URL hapa.",
            },
            signOnUrl: {
              label: "Kuandika kwenye URL",
              placeholder: "Utajifunza URL hapa.",
            },
            signingCertificate: {
              fileUploaded: "Faili ya kuwasilishwa",
              label: "Tarehe ya kuandika",
              removeFile: "Kuondoa faili",
              replaceFile: "Kutoa faili ya",
              uploadFile: "Kuingia faili",
            },
          },
          metadataUrl: {
            description:
              "Kwenye Vifungo <bold>SAML anayeishi kwenye eneo la ishara</bold> ukurasa wa kwanza, tafuta picha hiyo <bold>Cheti cha SAML</bold> sehemu na nakala yake <bold>Shirikisho la Apio la Metadata Url</bold>.. Paste chini.",
            label: "Utafiti wa URL",
            placeholder: "Utajifunza URL hapa.",
          },
          modes: {
            ariaLabel: "Ujenzi wa",
            manual: "Kuweka kwa manually",
            metadataUrl: "Kuongeza kwa njia ya metadata",
          },
        },
        mainHeaderTitle: "Kuweka Microsoft kwa kuingia",
        serviceProviderStep: {
          headerSubtitle: "Kuongeza ubunifu wa huduma kwa Microsoft Entra",
          serviceProviderFields: {
            acsUrl: {
              label: "URL ya Usalama (Usalama wa Huduma za Wateja)",
            },
            spEntityId: {
              label: "Ujumbe wa Kiwanda (Entity ID)",
            },
          },
          step1:
            "Kwa njia ya kuendesha, kufungua <bold>Utawala</bold> Kuanzisha na kuchagua Single Sign-on.",
          step2:
            "Katika hali ya <bold>Tumia njia ya moja kwa moja ya sig-on</bold> Mkutano wa Mkutano, <bold>SAML</bold>.",
          step3: "Kujua ya <bold>Mifumo ya msingi ya SAML</bold> Sehemu ya",
          step4:
            "Tumia kwa <bold>Mkataba wa Edit</bold>ya The <bold>Mifumo ya msingi ya SAML</bold> Paneli itakuwa wazi.",
          step5:
            "Kupata thamani yafuatayo kwa <bold>Ujumbe wa Kiwanda (Entity ID)</bold> na <bold>Ujumbe wa URL (ACS URL)</bold>:",
          step6:
            "Tumia kwa <bold>Kuokoa</bold> kwenye mzunguko wa juu. kuondoka kwenye mfunguko.",
          title: "Kuongeza maelezo ya huduma ya huduma",
        },
      },
      samlOkta: {
        assignUsersStep: {
          assignUsersInstructions: {
            paragraph:
              "Kuweka watumiaji au makundi kwa programu yako ya Okta kabla ya kuwa na uwezo wa kuingia na SSO",
            step1:
              "Katika tabia ya Okta, kuchagua <bold>Maandamano ya</bold> ya tab.",
            step2:
              "Kuweka wazi <bold>Tume ya</bold> Kupata na kuchagua <bold>Kuweka kwa watu</bold> au <bold>Kuweka kwa kundi</bold>.",
            step3: "Kuangalia kwa mtumiaji au kikundi cha kuagiza.",
            step4:
              "Kutoa kwa <bold>Tume ya</bold> pamoja na mtumiaji au kundi.",
            step5: "Kutoa kwa <bold>ya Done.</bold>",
          },
          headerSubtitle: "Kuweka watumiaji kwenye programu yako ya Okta",
        },
        attributeMappingStep: {
          attributeMappingTable: {
            columns: {
              expression: "Maonyesho ya",
              name: "Jina la Mkataba",
            },
            rows: {
              email: {
                expression: "user.profile.email",
                name: "Maelezo ya",
              },
              firstName: {
                expression: "user.profile.firstName",
                name: "Kwanza",
              },
              lastName: {
                expression: "user.profile.lastName",
                name: "Jina la mwisho",
              },
            },
          },
          headerSubtitle:
            "Kuanzisha sifa za Okta zinazohusiana katika jibu lako la SAML",
          paragraph: "Jibu yako ya SAML lazima kuunganisha sifa zifuatazo:",
          step1:
            "Katika orodha ya Okta, kupata <bold>Kuwakilisha taarifa</bold> Sehemu ya",
          step2:
            "Tumia kwa <bold>Kuongeza kwa maneno</bold> kwa kila asili, na kuingia jina na neno zifuatazo mifano:",
        },
        createAppStep: {
          completeSamlIntegrationInstructions: {
            step1:
              "kutoka kwa <bold>Maelezo ya Feedback</bold>Mchezo wa <bold>Hii ni programu ya ndani ambayo tumekuwa tukifanya.</bold>",
            step2:
              "Kutoa kwa <bold>Mwisho wa</bold> kufikia ufanisi wa ushirikiano.",
            title: "Kuendeleza ushirikiano wa SAML",
          },
          createAppInstructions: {
            step1:
              "Kuingia kwenye Okta na kwenda <bold>Msaada wa maombi.</bold>",
            step2:
              "Kutoa kwa <bold>Kuunda ushirikiano wa App.</bold> na kuchagua <bold>SAML 2.0.</bold>",
            step3:
              "Kuanzisha katika Mabadiliko ya Kimataifa. jina la app ni muhimu.",
            step4:
              "Kutoa kwa <bold>Siku ya pili</bold> kufikia mwisho wa kuunda maombi.",
            title: "Kuunda programu mpya ya SAML katika Okta",
          },
          headerSubtitle:
            "Kuunda na kuunda programu ya SAML katika Okta Dashboard yako",
          serviceProviderInstructions: {
            paragraph1:
              "Baada ya kufikia <bold>Mipango ya jumla</bold>Utaona kwa ajili ya <bold>Utawala wa SAML</bold> ya ukurasa.",
            paragraph2:
              "Kuongeza maeneo mawili haya kwenye programu yako ya Okta ili kuunda mtoa huduma yako.",
            serviceProviderFields: {
              acsUrl: {
                label: "Mkutano wa URL",
              },
              spEntityId: {
                label: "URI ya Uvuvi (SP Entity ID)",
              },
            },
            title: "Kuweka huduma ya huduma",
          },
        },
        identityProviderMetadataStep: {
          headerSubtitle: "Kuongeza data ya programu yako ya Okta",
          manual: {
            description:
              "Katika maombi yako ya Okta SAML, kwenda kwa <bold>Tuma ya</bold> kuingia na kurejea kwa thamani hizo.",
            issuer: {
              label: "Mwisho",
              placeholder: "Utajifunza URL hapa.",
            },
            signOnUrl: {
              label: "Kuandika kwenye URL",
              placeholder: "Utajifunza URL hapa.",
            },
            signingCertificate: {
              fileUploaded: "Faili ya kuwasilishwa",
              label: "Tarehe ya kuandika",
              removeFile: "Kuondoa faili",
              replaceFile: "Kutoa faili ya",
              uploadFile: "Kuingia faili",
            },
          },
          metadataUrl: {
            description:
              "Katika maombi yako ya Okta SAML, kwenda kwa <bold>Tuma ya</bold> kuingia na kuingia kwenye URL ya metadata.",
            label: "Utafiti wa URL",
            placeholder: "Utajifunza URL hapa.",
          },
          modes: {
            ariaLabel: "Ujenzi wa",
            manual: "Kuweka kwa manually",
            metadataUrl: "Kuongeza kwa njia ya metadata",
          },
        },
        mainHeaderTitle: "Kuweka Okta ya kazi",
      },
      unsupportedProvider: {
        description:
          "Msaada huu wa mtandao wa ujuzi haitazama katika toleo hili la ClerkUpgrade kwa toleo la hivi karibuni ili kuishia kuunda.",
        title: "Msaada wa Msaada",
      },
    },
    connectionScopeBanner: {
      subtitle__adding: "Shirika hili limekuwa na {{count}} Uunganisho wa SSO.",
      subtitle__editing:
        "Shirika hili lina {{count}} Mabadiliko hapa yanatumika tu kwa uhusiano huu.",
      title__adding: "Kuongeza uhusiano mpya wa SSO",
      title__editing: 'Mkutano wa »{{name}}"',
    },
    missingManageEnterpriseConnectionsPermission: {
      subtitle:
        "Tafadhali kuwasiliana na msimamizi wa shirika lako ili kuendeleza mapendekezo yako.",
      title: "Hakuna mamlaka ya kuendesha Single Sign-on (SSO)",
    },
    navbar: {
      title: "Utekelezaji wa Single Sign-On (SSO)",
    },
    organizationDomainsStep: {
      domainCard: {
        badge__claimed: "Kutumika kwa njia ya uhusiano mwingine",
        badge__expired: "Mwisho wa",
        badge__unverified: "Utekelezaji",
        badge__verified: "Uhakika wa",
        checkboxLabel: "matumizi {{domain}} Kwa ajili ya uhusiano huu",
        expiredAtLabel:
          "Utafiti wa Domain umefika {{ date | shortDate('en-US') }}Tafadhali kuangalia tena ili kuunda rekodi mpya ya DNS.",
        expiredLabel:
          "Utafiti wa Domain umefika. Tafadhali kuangalia tena ili kuunda rekodi mpya ya DNS.",
        removeButtonTooltip__lastVerifiedDomain:
          "Kwa kuunda SSO, ni muhimu kuwa na domain moja tu ya kuangalia.",
        removeButtonTooltip__lastVerifiedDomainActive:
          "Kila domain moja ya kuangalia inahitajika ili kuhifadhi SSO.",
        txtRecord: {
          hostLabel: "Mshirikisho / jina",
          instructions:
            "Kuongeza rekodi hii ya TXT kwa mtoa huduma yako ya DNS. Tutahakikisha mara moja rekodi inakuwa ya kuishi.",
          typeLabel: "aina ya",
          valueLabel: "thamani ya",
        },
        verifiedAtLabel: "ya kuangalia {{ date | shortDate('en-US') }}",
        verifyAgainButton: "Tafadhali angalia tena",
      },
      domainSuggestion: {
        formButtonPrimary__add: "kuongea kwa {{domain}}",
        messageLabel: "Maoni yako ya mtumiaji {{domain}}Je, unataka kuongeza?",
      },
      formButtonPrimary__add: "kuongea kwa",
      formFieldInputPlaceholder__domain:
        "Kuanzisha tovuti yako hapa na click kuongeza ili kuanza",
      formFieldLabel__domain: "Mikoa ya",
      removeDomainDialog: {
        cancelButton: "Ghairi",
        removeButton: "Kuondoa Domain",
        subtitle__active:
          "Unaanza kuondoa {{domain}} kutoka kwa uhusiano huu wa biashara. watumiaji hawezi kuingia na {{domain}} ya sasa.",
        subtitle__inactive:
          "Unaanza kuondoa {{domain}} kwa uhusiano huu wa biashara.",
        title: "Kuondoa Domain",
      },
      subtitle:
        "Ongeza na kuthibitisha umiliki wa milki ambazo tengenezo lenu latumia kutia sahihi, kisha chagua zile ambazo uhusiano huu unazihusisha.",
      title: "Kuongeza Domains ya SSO",
    },
    resetConnectionDialog: {
      cancelButton: "Ghairi",
      confirmationFieldLabel: "aina ya ‘{{name}}“Kwa chini ya kuendelea",
      confirmationFieldPlaceholder: "{{name}}",
      resetButton: "Kuunganisha tena",
      subtitle:
        'Je, unajua kwamba unataka kurejesha uhusiano wa "{{name}}"? hatua hii ni isiyo ya kurudi na utakuwa na kuunda hatua zote tena',
      title: "Kuunganisha tena",
    },
    selectProviderStep: {
      oidc: {
        groupLabel: "Ushirikiano wa OpenID (OIDC)",
        oidcProvider: "Msaada wa OIDC",
      },
      saml: {
        customSaml: "Msaada wa samla",
        google: "Mkutano wa Google",
        groupLabel: "SAML",
        microsoft: "Microsoft Entra (kwa sasa AD)",
        okta: "Mkakati wa kazi wa Okta",
      },
      subtitle: "Utahitaji maelezo ya kuunganisha katika hatua inayofuata",
      title: "Utafuta waambie wa uhakika wako",
      warning:
        "Mara baada ya kuamua mtoa huduma, huwezi kubadilika tena mpaka muundo wa uendeshaji umeishia",
    },
    signingCertificates: {
      addCertificate: "Kuongeza ushahidi",
      expired: "Mwisho wa {{date}}",
      expires: "kufikia {{date}}",
      expiryAfterSave: "Utafiti wa kufikia baada ya kuokoa.",
      fileUnreadable: "Hiyo ni ya kuandika, siwezi kuandika tena.",
      notACertificate: "Moja ya faili zilizotolewa si ushahidi.",
      primary: "Mtaalamu wa kwanza",
      primaryTooltip:
        "Kuanzishwa kwanza wakati wa kuangalia kwa ajili ya kuingia. kila ushahidi katika orodha hii ni kuaminika.",
      removeCertificate: "Kuondoa ushahidi wa",
    },
    testConfigurationStep: {
      error__noSuccessfulTestRun:
        "Unahitaji angalau moja ya mazoezi ya mafanikio ya kuendesha kabla ya unaweza kuendelea.Kuzalisha URL ya maombi na kuishia mzunguko wa maombi.",
      subtitle:
        "Kuingia kupitia URL ya jaribio ili kuthibitisha kuunganisha SSO yako imeandikwa vizuri",
      testResults: {
        actionLabel__refresh: "Kuanzisha logs",
        empty: {
          subtitle:
            "Tumia kwa <bold>Utafiti wa URL</bold> Kuendesha mazoezi yako ya kwanza",
          title: "Hakuna matokeo ya mazoezi",
        },
        polling: "Tunaendelea kuangalia kwa ajili ya kufikia mazoezi ya ...",
        status__failed: "Hatahivyo",
        status__pending: "Mwisho wa",
        status__success: "Mafanikio ya",
        title: "Matokeo ya Test yako",
      },
      testRunDetails: {
        howToFix: {
          actionLabel__viewDocumentation: "Kuona maelezo ya",
          oauth_access_denied: {
            description:
              "Hatua hii hutokea wakati mtumiaji amekataa au kuacha kwenye ekrani ya uamuzi wa mtumiaj wa OAuth, au mtumiaja amekubali maombi ya uwazi. Kuanzisha kuwa uamuzi wowote wa maombi (Utaalamu wa Mteja na Utaalamu ya Mteja) ni sahihi.",
          },
          oauth_fetch_user_error: {
            intro: "Ili kurekebisha makosa hii, kufuata hatua hizi:",
            step1:
              "Uhakikisha kwamba OAuth spots zilizoandikwa katika mipangilio yako ya uhusiano ni pamoja na uhakika wa kuandika maelezo ya profile ya mtumiaji.",
            step2:
              "kuhakikisha kwamba URL ya mwisho ya habari ya mtumiaji ni iliyoundwa vizuri.",
          },
          oauth_token_exchange_error: {
            description:
              "Uhakikisha kwamba ID ya Mteja na Sekreti ya Mtaalamu wa programu yako ya OAuth ni ya kutosha na inajumuisha uhakika kutoka kwa dashboard ya mtoa huduma yako ya oAuth.",
          },
          saml_email_address_domain_mismatch: {
            description:
              "Uhakikisha kwamba mtumiaji anajiri na anwani ya barua pepe ambayo inafaa na moja ya domains inayowezekana kwa uhusiano huu. Ikiwa unahitaji kuongeza domains zaidi, update domains zilizowezeshwa katika mipangilio yako ya uhusiano.",
          },
          saml_response_relaystate_missing: {
            description:
              "Uhakika kwamba mtoa huduma yako ya ujuzi ni kurudi kwa sahihi Parameters ya RelayState ambayo ilitolewa katika mahitaji ya awali.",
          },
          saml_user_attribute_missing: {
            intro: "Ili kurekebisha makosa hii, kufuata hatua hizi:",
            step1:
              "Kuingia kwenye dashboard ya uendeshaji wa mtumiaji wako wa uhakika.",
            step2:
              "Kuendesha kwenye mipangilio ya SAML ya programu yako au kuwakilisha muundo wa mapato.",
            step3:
              "Uhakika kwamba asili ya 'mail' ni mapato sahihi katika barua ya barua pepe ya mtumiaji.",
          },
          sectionTitle: "Jinsi ya kurekebisha",
        },
        parsedUserInfo: {
          email: "Email",
          firstName: "Jina la kwanza",
          sectionTitle: "Taarifa ya mtumiaji",
        },
        runDetails: {
          actionLabel__copied: "ya kupiga",
          actionLabel__copy: "Maelezo ya Kifungu",
          errorCode: "Mifano ya Mifumo",
          fullMessage: "ujumbe wa kamili",
          sectionTitle: "Kuendesha maelezo ya",
          status: "Hali",
          timestamp: "Mkutano wa",
        },
        title: "Utafiti wa Run",
      },
      testUrl: {
        actionLabel__open: "Utafiti wa URL",
      },
      title: "Kuangalia uhusiano wako wa SSO",
    },
  },
  createOrganization: {
    formButtonSubmit: "Kuunda shirika",
    invitePage: {
      formButtonReset: "Utawala wa",
    },
    title: "Kuunda shirika",
  },
  dates: {
    lastDay: "Mnamo jana katika {{ date | timeString('en-US') }}",
    next6Days:
      "{{ date | weekday('en-US','long') }} kwa {{ date | timeString('en-US') }}",
    nextDay: "Siku ya usiku {{ date | timeString('en-US') }}",
    numeric: "{{ date | numeric('en-US') }}",
    previous6Days:
      "Mwisho wa {{ date | weekday('en-US','long') }} kwa {{ date | timeString('en-US') }}",
    sameDay: "Leo kwa {{ date | timeString('en-US') }}",
  },
  dividerText: "au",
  footerActionLink__alternativePhoneCodeProvider:
    "Kuwasilisha barua kwa SMS badala ya",
  footerActionLink__useAnotherMethod: "Tumia njia nyingine",
  footerPageLink__help: "Msaada wa",
  footerPageLink__privacy: "Usalama wa",
  footerPageLink__terms: "Mkataba wa",
  formButtonPrimary: "Endelea",
  formButtonPrimary__verify: "Thibitisha",
  formFieldAction__forgotPassword: "Umesahau nenosiri?",
  formFieldAction__hidePassword: "Kuacha password",
  formFieldAction__showPassword: "Kuonyesha password",
  formFieldError__matchingPasswords: "Mchezo wa Mchango.",
  formFieldError__notMatchingPasswords: "Maelezo ya barua pepe haipaswi.",
  formFieldError__verificationLinkExpired:
    "Maelezo ya kuangalia ni ya mwisho. tafadhali tafadhari link mpya.",
  formFieldHintText__optional: "Si lazima",
  formFieldHintText__slug:
    "Slay ni ID ya mtu inayoweza kusoma ambayo inapaswa kuwa ya kipekee. ni mara nyingi hutumiwa katika URLs.",
  formFieldInputPlaceholder__apiKeyDescription:
    "Hebu tuone kwa nini unatengeneza nyenzo hii",
  formFieldInputPlaceholder__apiKeyExpirationDate: "Tarehe ya kuchagua",
  formFieldInputPlaceholder__apiKeyName: "Kuingia jina lako la siri",
  formFieldInputPlaceholder__backupCode: "Weka msimbo wa akiba",
  formFieldInputPlaceholder__confirmDeletionUserAccount: "Futa akaunti",
  formFieldInputPlaceholder__emailAddress: "Weka anwani ya barua pepe",
  formFieldInputPlaceholder__emailAddress_username:
    "Weka barua pepe au jina la mtumiaji",
  formFieldInputPlaceholder__emailAddresses: "ya mfano@email.com, mfano2@email",
  formFieldInputPlaceholder__firstName: "Jina la kwanza",
  formFieldInputPlaceholder__lastName: "Jina la ukoo",
  formFieldInputPlaceholder__organizationDomain: "Mfano.com",
  formFieldInputPlaceholder__organizationDomainEmailAddress: "you@example.com",
  formFieldInputPlaceholder__organizationName: "jina la shirika",
  formFieldInputPlaceholder__organizationSlug: "Mimi-Mimi",
  formFieldInputPlaceholder__password: "Weka nenosiri lako",
  formFieldInputPlaceholder__phoneNumber: "Weka namba yako ya simu",
  formFieldInputPlaceholder__signUpPassword: "Tengeneza nenosiri",
  formFieldInputPlaceholder__username: "Weka jina la mtumiaji",
  formFieldInput__emailAddress_format: "Mfano wa mfano: name@example.com",
  formFieldLabel__apiKey: "Mchezo wa moto",
  formFieldLabel__apiKeyDescription: "Maelezo",
  formFieldLabel__apiKeyExpiration: "Utaratibu",
  formFieldLabel__apiKeyName: "Neno ya siri ya msingi",
  formFieldLabel__automaticInvitations:
    "Kuwezesha maombi ya moja kwa moja kwa ajili ya Domain hii",
  formFieldLabel__backupCode: "Msimbo wa akiba",
  formFieldLabel__confirmDeletion: "Uteuzi wa",
  formFieldLabel__confirmPassword: "Thibitisha nenosiri",
  formFieldLabel__currentPassword: "Nenosiri la sasa",
  formFieldLabel__emailAddress: "Anwani ya barua pepe",
  formFieldLabel__emailAddress_username: "Barua pepe au jina la mtumiaji",
  formFieldLabel__emailAddresses: "Anwani za barua pepe",
  formFieldLabel__firstName: "Jina la kwanza",
  formFieldLabel__lastName: "Jina la ukoo",
  formFieldLabel__newPassword: "Nenosiri jipya",
  formFieldLabel__organizationDomain: "Mikoa ya",
  formFieldLabel__organizationDomainDeletePending:
    "Kuondoa maombi na mapendekezo ya kuja",
  formFieldLabel__organizationDomainEmailAddress: "Utafiti wa barua pepe",
  formFieldLabel__organizationDomainEmailAddressDescription:
    "Kutoa anwani ya barua pepe chini ya kikoa hii ili kupata code na kuangalia kikoa hiyo.",
  formFieldLabel__organizationName: "Jina",
  formFieldLabel__organizationSlug: "Mwisho wa",
  formFieldLabel__passkeyName: "Jina la Passkey",
  formFieldLabel__password: "Nenosiri",
  formFieldLabel__phoneNumber: "Namba ya simu",
  formFieldLabel__role: "Mchezo",
  formFieldLabel__signOutOfOtherSessions: "Ondoka kwenye vifaa vingine vyote",
  formFieldLabel__username: "Jina la mtumiaji",
  identityPreviewEditButton__emailAddress: "Usalama wa barua pepe",
  identityPreviewEditButton__identifier: "Msimamo wa Edit",
  identityPreviewEditButton__phoneNumber: "Ndoa ya Usalama",
  impersonationFab: {
    action__signOut: "Ondoka",
    title: "imeandikwa katika {{identifier}}",
  },
  lastAuthenticationStrategy: "Ilitumika mara ya mwisho",
  maintenanceMode:
    "Sisi sasa tunachukua usimamizi, lakini si wasiwasi, inapaswa kuwa zaidi ya dakika kadhaa.",
  membershipRole__admin: "Msimamizi",
  membershipRole__basicMember: "Mtu wa",
  membershipRole__guestMember: "Mshukuru",
  oauthConsent: {
    action__allow: "Kuwezesha",
    action__deny: "Msimamo wa",
    clientIdentity: {
      dynamic:
        "{{applicationName}} imeandikwa, hivyo jina na logo yake hauwezi kutibiwa.",
      metadataDocument: "maelezo yaliyotolewa na {{metadataHost}}.",
    },
    offlineAccessNotice:
      "Utaendelea kuandika mpaka kuandika au kuondoa upatikanaji.",
    organizationSelect: {
      limit: "Unaweza kuchagua juu ya {{limit}} ya mashirika.",
      placeholder: "Uamuzi wa shirika",
      selectedCount: "{{count}} Ushirikiano",
    },
    redirectNotice:
      "Ikiwa unakubali, programu hii itakuwa kurekebisha kwa {{domainAction}}.",
    redirectUriModal: {
      subtitle:
        "Hakikisha kwamba unawaamini {{applicationName}} Na kwamba ni juu yake ufufuo {{applicationName}}.",
      title: "Utawala wa URL",
    },
    scopeList: {
      privateMetadata:
        "Data yako ya kibinafsi iliyoundwa na {{applicationName}}ambayo inaweza kuwa na taarifa ya kuvutia",
      title: "Hii itakusaidia {{applicationName}} Ufikiaji wa:",
    },
    subtitle: "Unataka kufikia {{applicationName}} Kwa jina la {{identifier}}",
    viewFullUrl: "Utaona URL ya Kazi",
    warning:
      "Hakikisha kwamba unawaamini {{applicationName}} ({{domainAction}}). Huenda unasambaza habari nyetivu kwa kutumia tovuti hii au programu hiyo.",
  },
  oauthDeviceVerification: {
    action__tryAnotherCode: "Kuingia code nyingine",
    confirmation: {
      action__approve: "Tume ya",
      action__deny: "Msimamo wa",
      scopeListTitle: "Hii itakusaidia {{applicationName}} Ufikiaji wa:",
      subtitle: "Kueleza maombi hii kwa {{identifier}}",
      title: "Kuwezesha {{applicationName}} Kufikia akaunti yako?",
      warning:
        "Tunaweza tu kukubali maombi hii ikiwa unaanza kwenye kifaa chako cha pili.",
    },
    error: {
      expiredSubtitle: "Kuanzisha kwenye kifaa chako.",
      expiredTitle: "Kodi hii imekamilika",
      genericSubtitle: "Tafadhali angalia uhusiano wako na kujaribu tena.",
      genericTitle: "Sisi hatuwezi kuangalia code hii",
      invalidCode: "Kuingia kwa code ya nyota ya sahihi.",
      rateLimitedSubtitle: "Tazama kabla ya kujaribu code nyingine.",
      rateLimitedTitle: "Majaribio mengi mno",
      unknownCode: "Sikuweza kutafuta code hiyo. kuangalia na kujaribu tena.",
    },
    start: {
      action__continue: "Endelea",
      subtitle:
        "Kuingia code iliyoonyeshwa kwenye kifaa au app unataka kuwasilisha.",
      title: "Kuangalia kwa ajili ya vifaa",
      userCodeLabel: "Mipango ya Kodi",
    },
    status: {
      alreadyApprovedSubtitle: "Kuanzisha kwenye kifaa chako ili kuendelea.",
      alreadyApprovedTitle: "Unaweza kutimiza hii",
      alreadyDecidedSubtitle:
        "Hiyo ilitolewa mahali pa nyingine. kurudi kwenye kifaa chako.",
      alreadyDecidedTitle: "Maombi hayo yamekamilika tayari",
      alreadyDeniedSubtitle:
        "Kuanzisha kwenye kifaa chako ikiwa unataka kujaribu tena.",
      alreadyDeniedTitle: "Maombi hayo yameshindwa",
      approvedSubtitle:
        "Unaweza kurejesha maombi hii. kurudi kwenye kifaa chako ili kuendelea.",
      approvedTitle: "Mipango ya kutimiza",
      consumedSubtitle: "Uwanja wako unapatikana. unaweza kufunga jengo hili.",
      consumedTitle: "Kodi hii imekuwa ikitumiwa",
      deniedSubtitle:
        "Unaweza kurejea kwenye simu yako, na kurudi kwenye simu.",
      deniedTitle: "Huruhusiwi kuingia",
    },
  },
  organizationList: {
    action__createOrganization: "Kuunda shirika",
    action__invitationAccept: "Kuunganisha",
    action__suggestionsAccept: "Maombi ya kuingia",
    createOrganization: "Kutoa Ushirikiano",
    invitationAcceptedLabel: "kuunganishwa",
    subtitle: "ili kuendelea kwenye {{applicationName}}",
    suggestionsAcceptedLabel: "Mwisho wa kukubali",
    title: "Kuchagua akaunti ya",
    titleWithoutPersonal: "Kuchagua shirika",
  },
  organizationProfile: {
    apiKeysPage: {
      title: "Mchezo wa moto",
    },
    badge__automaticInvitation: "Maombi ya moja kwa moja",
    badge__automaticSuggestion: "Maombi ya moja kwa moja",
    badge__enterpriseSso: "Mkataba wa SSO",
    badge__manualInvitation: "Hakuna usajili wa automatic",
    badge__unverified: "Utekelezaji",
    billingPage: {
      accountCreditsSection: {
        title: "Kodi ya akaunti",
        viewHistory: "Angalia historia ya credit",
      },
      creditHistoryPage: {
        tableHeader__amount: "Idadi ya",
        tableHeader__date: "Tarehe ya",
        title: "Historia ya akaunti ya credit",
      },
      paymentHistorySection: {
        empty: "Hakuna historia ya malipo",
        notFound: "Utafiti wa malipo hauwezi kuja",
        tableHeader__amount: "Idadi ya",
        tableHeader__date: "Tarehe ya",
        tableHeader__status: "Hali",
      },
      paymentMethodsSection: {
        actionLabel__default: "Kuweka kwa default",
        actionLabel__remove: "Ondoa",
        add: "Kuongeza njia mpya ya malipo",
        addSubtitle: "Kuongeza njia mpya ya malipo kwenye akaunti yako.",
        cancelButton: "Ghairi",
        formButtonPrimary__add: "Kuongeza njia ya malipo",
        formButtonPrimary__pay: "Kutoa kwa {{amount}}",
        payWithTestCardButton: "Kazi ya kadi ya mazoezi",
        removeMethod: {
          messageLine1: "{{identifier}} itakuwa kuondolewa kutoka akaunti hii.",
          messageLine2:
            "Usiwezi tena kutumia njia hii ya malipo na yoyote ya kurejesha maombi yanayohusiana na hii haitakuwa kazi tena.",
          successMessage: "{{paymentMethod}} imechukuliwa kutoka akaunti yako.",
          title: "Kuondoa njia ya malipo",
        },
        title: "Mtaalamu wa Kadi",
      },
      start: {
        headerTitle__payments: "Mipango ya",
        headerTitle__plans: "mipango ya",
        headerTitle__statements: "Maandamano",
        headerTitle__subscriptions: "Maandamano ya",
      },
      statementsSection: {
        empty: "Hakuna taarifa ya kuonyesha",
        itemCaption__paidForPlan: "Kutoa kwa {{plan}} {{period}} Mipango ya",
        itemCaption__payerCredit: "Uwekezaji wa akaunti ya kiwango cha",
        itemCaption__proratedCredit:
          "Msaada wa kufikia kwa matumizi ya sehemu ya mkataba wa awali",
        itemCaption__subscribedAndPaidForPlan:
          "kuwasilishwa na kulipwa kwa {{plan}} {{period}} Mipango ya",
        notFound: "Maoni ya kutokuwa na",
        tableHeader__amount: "Idadi ya",
        tableHeader__date: "Tarehe ya",
        title: "Maandamano",
        totalPaid: "Kila ya kulipwa",
      },
      subscriptionsListSection: {
        actionLabel__manageSubscription: "Dhibiti",
        actionLabel__newSubscription: "Kuingia kwenye mpango",
        actionLabel__switchPlan: "Mchakato wa Switch",
        includedSeatsUsage: "{{includedSeats}} Mkutano wa pamoja",
        overview: "Utazamo wa",
        paidSeatsUsage: "{{seatsQuantity}} Mkutano wa X {{amount}}",
        seatLimit: "juu ya {{seatLimit}} Mkutano",
        seatLimitAndIncludedSeats:
          "juu ya {{seatLimit}} Mkutano wa ({{includedSeats}} ya pamoja)",
        tableHeader__edit: "Hariri",
        tableHeader__plan: "Mipango ya",
        tableHeader__startDate: "Tarehe ya kuanza",
        title: "Maandamano ya",
      },
      subscriptionsSection: {
        actionLabel__default: "Dhibiti",
      },
      switchPlansSection: {
        title: "Mchakato wa Switch",
      },
      title: "Kazi ya",
    },
    createDomainPage: {
      subtitle:
        "Wateja na majina ya barua pepe katika eneo hili wanaweza kuingia kwa shirika moja kwa moja au kuomba kuingia.",
      title: "Kuongeza Domain",
    },
    invitePage: {
      detailsTitle__inviteFailed:
        "Maombi ya kuwasilisha maombi ya barua pepe haiwezi kuwasilishwa.Hakuna maombi tayari kuwasilia kwa majina ya baridi ya barabara ya barabarani ya barbari ya barbarani ya Barbarani: {{email_addresses}}.",
      formButtonPrimary__continue: "Kuwasilisha maombi",
      formButtonPrimary__purchaseSeats: "Kupata mahali pa zaidi",
      selectDropdown__role: "Chagua jukumu la",
      subtitle:
        "Kuingia au kuingia moja au zaidi ya majina ya barua pepe, iliyochaguliwa kwa nafasi au commas.",
      successMessage: "Maombi yanayotumika kwa mafanikio",
      title: "Kuomba wanachama mpya",
    },
    membersPage: {
      action__invite: "Mkutano wa",
      action__search: "Utafiti wa",
      activeMembersTab: {
        menuAction__remove: "Kuondoa Mshirika",
        tableHeader__actions: "Hatua",
        tableHeader__joined: "kuunganishwa",
        tableHeader__role: "Mchezo",
        tableHeader__user: "Mtumiaji",
      },
      alerts: {
        roleSetMigrationInProgress: {
          subtitle:
            "We are updating the available roles. Once that’s done, you’ll be able to update roles again.",
          title: "Mchezo wa kuondolewa kwa muda",
        },
      },
      detailsTitle__emptyRow: "Hakuna washiriki wa kuonyesha",
      invitationsTab: {
        autoInvitations: {
          headerSubtitle:
            "Kutuma watumiaji kwa kuunganisha kikoa ya barua pepe na shirika lako. Kila mtu anayekusanya kikoa cha barua Pepe anaweza kuingia katika shirika hili wakati wowote.",
          headerTitle: "Maombi ya moja kwa moja",
          primaryButton: "Utawala wa Domains ya Kuangalia",
        },
        table__emptyRow: "Hakuna maombi ya kuonyesha",
      },
      invitedMembersTab: {
        menuAction__revoke: "Kuondoa maombi ya",
        tableHeader__invited: "Mkutano",
      },
      requestsTab: {
        autoSuggestions: {
          headerSubtitle:
            "Wataalamu ambao wanaandikisha na kikoa ya barua pepe inayofaa, watakuwa na uwezo wa kuona mapendekezo ya kuomba kujiunga na shirika lako.",
          headerTitle: "Maombi ya moja kwa moja",
          primaryButton: "Utawala wa Domains ya Kuangalia",
        },
        menuAction__approve: "Tume ya",
        menuAction__reject: "Kataa",
        tableHeader__requested: "Ufikiaji wa kuomba",
        table__emptyRow: "Hakuna mahitaji ya kuonyesha",
      },
      start: {
        headerTitle__invitations: "Maombi ya",
        headerTitle__members: "Wanachama",
        headerTitle__requests: "Maombi ya",
      },
    },
    navbar: {
      apiKeys: "Mchezo wa moto",
      billing: "Kazi ya",
      description: "Utawala wa shirika yako.",
      general: "Mkuu",
      members: "Wanachama",
      security: "Usalama",
      title: "Ushirikiano",
    },
    plansPage: {
      alerts: {
        noPermissionsToManageBilling:
          "Hakuna mamlaka ya kuendesha malipo kwa shirika hili.",
        planMembershipLimitExceeded:
          "Ushirikiano wako unakuwa {{count}} wa wa wa (ikiwa ni pamoja na wito wa kuja). mpango huu tu inaweza {{limit}} wa wanachama.",
      },
      title: "mipango ya",
    },
    profilePage: {
      dangerSection: {
        deleteOrganization: {
          actionDescription:
            "aina ya ‘{{organizationName}}“Kwa chini ya kuendelea.",
          messageLine1: "Je, unakumbuka kwamba unataka kuondoa shirika hili?",
          messageLine2: "Hatua hii ni ya kawaida na isiyowezekana.",
          successMessage: "Unaweza kuondoa shirika hilo.",
          title: "Usalama wa shirika",
        },
        leaveOrganization: {
          actionDescription:
            "aina ya ‘{{organizationName}}“Kwa chini ya kuendelea.",
          messageLine1:
            "Je, unajua kwamba unataka kuondoka shirika hili? Unaweza kupoteza upatikanaji wa shirika hilo na maombi yake.",
          messageLine2: "Hatua hii ni ya kawaida na isiyowezekana.",
          successMessage: "Unaweza kuondoka kwa ajili ya shirika hilo.",
          title: "Kutoa shirika",
        },
        title: "Hatari ya",
      },
      domainSection: {
        menuAction__manage: "Dhibiti",
        menuAction__remove: "Futa",
        menuAction__verify: "Thibitisha",
        primaryButton: "Kuongeza Domain",
        subtitle:
          "Kuwezesha watumiaji kuingia katika shirika moja kwa moja au kuomba kuingia kwa msingi wa domain ya barua pepe iliyotolewa.",
        title: "Utafiti wa Domains",
      },
      successMessage: "Tengenezo hilo limeboreshwa.",
      title: "Utafiti wa Profili",
    },
    removeDomainPage: {
      messageLine1: "Ujumbe wa Email {{domain}} itakuwa kuondolewa.",
      messageLine2:
        "Wateja hawezi kuingia kwenye shirika moja kwa moja baada ya hii.",
      successMessage: "{{domain}} imewasilishwa kwa",
      title: "Kuondoa Domain",
    },
    securityPage: {
      connectionPage: {
        actions: {
          activate: "ya Aktifika",
          continueSetup: "Mwisho wa Setup",
        },
        dangerZone: {
          deactivateButton: "Kuacha kuunganisha",
          removeButton: "Kuondoa uhusiano",
          title: "Mikoa ya hatari",
        },
        domains: {
          title: "Mikoa",
        },
        identityProvider: {
          certificateExpires: "Tarehe ya kufikia",
          certificates: "Maonyesho ya",
          certificatesCount: "{{count}} Maonyesho ya",
          certificatesSummary:
            "{{count}} Tarehe ya kwanza, kufikia muda wa {{date}}",
          certificatesSummaryExpired:
            "{{count}} Tarehe ya kufikia, moja ya kuachwa {{date}}",
          clientSecret: {
            placeholder: "Kwenye uongo wa kuhifadhi siri ya sasa",
          },
          editButton: "Hariri",
          form: {
            title: "Msaada wa Uwekezaji wa Ufafanuzi",
          },
          title: "Msaada wa Uwezekano",
        },
        name: {
          editButton: "Hariri",
          form: {
            title: "Mkutano wa Neno",
          },
          title: "Jina",
        },
        serviceProvider: {
          acsUrl: "Ushirikiano wa Huduma ya Wateja (ACS) URL",
          entityId: "ID ya Kiwanda",
          metadataUrl: "Utafiti wa URL",
          redirectUri: "Uri ya Uri",
          title: "Msaada wa huduma",
        },
        settings: {
          allowAdditionalIdentifiers: {
            description:
              "Wanachama wanaweza kuhifadhi njia nyingine za kujiandikisha.",
            label: "Kuwezesha idadi ya idadi",
          },
          allowIdpInitiated: {
            description:
              "Maombi inaweza kuanza kutoka kwa mtoa huduma ya ujuzi.",
            label: "Kuwezesha kuingia kwa idP",
          },
          allowSubdomains: {
            description: "Pia ni pamoja na subdomains ya kuunganisha.",
            label: "Kuwezesha subdomains",
          },
          forceAuthn: {
            description:
              "Kurejesha tena kwa mtoa huduma ya ujuzi kwa kila maonyesho.",
            label: "Usalama wa nguvu",
          },
          syncUserAttributes: {
            description:
              "Kurejesha jina na barua pepe kutoka kwa mtoa huduma ya ujuzi kwa kila maonyesho.",
            label: "Mifano ya mtumiaji ya Sync",
          },
          title: "Mipangilio",
        },
      },
      directorySyncSection: {
        badge__active: "Inatumika",
        badge__inactive: "Ukiwa na",
        badge__ssoRequired: "SSO ilitaka",
        description:
          "Kuhifadhi wanachama wa shirika zinazounganishwa na mtoa huduma yako ya kimkakati. Inahitaji uhusiano wa SSO.",
        error__load: "Hakuna uwezo wa kuhamisha Directory Sync",
        menuAction__activate: "ya Aktifika",
        menuAction__deactivate: "Kuacha kuingia",
        menuAction__edit: "Hariri",
        menuAction__remove: "Ondoa",
        primaryButton__configure: "Ujenzi wa",
        removeDialog: {
          confirmButton: "Kuondoa Msimamo wa Msimamizi",
          subtitle:
            "Je, wewe ni kuhakikisha unataka kuondoa Sync ya direktori? hatua hii ni isiyo ya kurudi: direktori na token ya mwenyeji wake ni kuondolewa na mtoa huduma yako ya ujuzi hauwezi kuhifadhi wanachama.",
          title: "Kuondoa Msimamo wa Msimamizi",
        },
        title: "Mkutano wa Sync",
      },
      removeDialog: {
        confirmButton: "Kuondoa uhusiano",
        subtitle:
          'Je, unajua kwamba unataka kuondoa uhusiano? "{{name}}"? hatua hii ni isiyo ya kurudi na kuondoa uhusiano na muundo wake wote.',
        title: "Kuondoa uhusiano wa SSO",
      },
      ssoBypassPage: {
        action__add: "kuongea kwa",
        action__search: "Watafuta watumiaji",
        addForm: {
          emailPlaceholder: "Kuingia kwenye barua pepe ya mshiriki",
          error__allAlreadyAdded:
            "Kila mtu ambaye ana nafasi hiyo tayari amekuwa kwenye orodha ya kuwezesha.",
          error__alreadyAdded:
            "Mtu huyo tayari amekuwa kwenye orodha ya kuwezesha.",
          error__memberNotFound:
            "Hakuna mshiriki wa shirika hili anaweza kuwa na anwani ya barua pepe hiyo.",
          modeLabel: "Kuongeza kwa",
          mode__email: "Email",
          mode__role: "Mchezo",
          roleOption: "{{role}} ({{count}})",
          roleWarning:
            "orodha hii si kuunganisha, wanachama huendeshwa kwa manually.",
          submitButton: "Kuongeza wanachama",
          subtitle:
            "Wanachama katika orodha hii wanaweza kuingia kwa code ya barua pepe wakati SSO haiwezekani.",
          title: "Kuongeza wanachama",
        },
        bulkResult: {
          added: "ya kuongeza {{count}} Wanachama",
          addedMember: "Mshiriki wa Mkutano wa Mafanikio",
          added__one: "1 wawakilishi",
          domainNotServed:
            "{{count}} Wanachama hawakuweza kuongezwa kwa sababu anwani ya barua pepe yao haitumiki kwa njia ya uhusiano.",
          domainNotServed__one:
            "1 wa wanachama hawezi kuongezwa kwa sababu anwani yao ya barua pepe haijulikani kwa njia ya uhusiano.",
          notMember:
            "{{count}} Wanachama hawawezi kuongezeka kwa sababu wao hawana tena katika shirika.",
          notMember__one:
            "1 wanachama hawakuweza kuongezeka kwa sababu wao hawana tena katika shirika.",
          unknown: "{{count}} Wanachama hawawezi kuongezeka.",
          unknown__one: "1 Mshiriki hawakuweza kuongezeka.",
        },
        table: {
          emptyState: "Hakuna washiriki katika orodha ya kuwezesha",
          emptyState__search: "Hakuna washiriki wanaofaa kwa utafutaji wako",
          header__actions: "Hatua",
          header__user: "Mtumiaji",
          menuAction__remove: "Ondoa",
        },
        title: "Mchezo wa Bypass",
      },
      ssoBypassSection: {
        allowlistCount: "{{count}} Wanachama",
        allowlistCount__one: "1 wa wanachama",
        allowlistLabel: "Tazama kwa ajili ya:",
        description:
          "Wanachama katika orodha hii wanaweza kuingia kwa code ya barua pepe wakati SSO haiwezekani.",
        error__load: "Sio inaweza kuhamisha orodha ya kuwezesha SSO",
        menuAction__manage: "Dhibiti",
        title: "Mchezo wa Bypass",
      },
      ssoSection: {
        badge__active: "Inatumika",
        badge__inProgress: "kwa maendeleo",
        badge__inactive: "Ukiwa na",
        badge__unconfigured: "Haki ya kufikiri",
        descriptionLine1:
          "Kuomba wanachama na domain ya barua pepe ya kukabiliana kujiandikisha kupitia mtoa huduma yako ya kimkakati.",
        domainLabel: "Mikoa ya",
        menuAction__activate: "ya Aktifika",
        menuAction__continue: "Ufuatiliaji wa",
        menuAction__deactivate: "Kuacha kuingia",
        menuAction__edit: "Hariri",
        menuAction__remove: "Ondoa",
        primaryButton__addConnection: "Kuongeza uhusiano",
        primaryButton__configure: "Ujenzi wa",
        primaryButton__continueConfiguration: "Ufuatiliaji wa",
        primaryButton__startConfiguration: "Kuanzisha Usalama",
        title: "SSO",
        tooltip:
          "Wanachama bila ya kikoa ya kukabiliana bado wanaweza kuingia kwa kutumia njia ya auth zilizopo. Wanachamaji wapya watakuwa wakitolewa kwa {{role}} katika shirika hili.",
        tooltipLabel: "Habari zaidi",
        tooltip__noRole:
          "Wanachama bila ya kikoa ya kukabiliana bado wanaweza kuingia kwa kutumia njia za auth zilizopo.",
      },
      title: "Usalama",
    },
    start: {
      headerTitle__general: "Mkuu",
      headerTitle__members: "Wanachama",
      membershipSeatUsageLabel: "{{count}} ya {{limit}} Miji ya kutumika",
      profileSection: {
        primaryButton: "Utafiti wa Profili",
        title: "Wasifu",
        uploadAction__title: "Logo ya",
      },
    },
    verifiedDomainPage: {
      dangerTab: {
        calloutInfoLabel:
          "Kuondoa tovuti hii itakabiliwa na watumiaji waliochaguliwa.",
        removeDomainActionLabel__remove: "Kuondoa Domain",
        removeDomainSubtitle:
          "Ondoa eneo hili kutoka kwenye milki zenu zilizothibitishwa",
        removeDomainTitle: "Kuondoa Domain",
      },
      enrollmentTab: {
        automaticInvitationOption__description:
          "Watumiaji wanatakiwa kuingia katika shirika wakati wanatajiri na wanaweza kuingia wakati wowote.",
        automaticInvitationOption__label: "Maombi ya moja kwa moja",
        automaticSuggestionOption__description:
          "Wataalamu wanapata wito wa kuomba kujiunga, lakini lazima iwe imeidhinishwa na admin kabla ya kuwa na uwezo wa kujiunga na shirika.",
        automaticSuggestionOption__label: "Maombi ya moja kwa moja",
        calloutInfoLabel:
          "Mabadiliko ya njia ya kujiandikisha itaathiri watumiaji wapya tu.",
        calloutInvitationCountLabel:
          "Maombi ya muda mrefu ya kuwasilisha kwa watumiaji: {{count}}",
        calloutSuggestionCountLabel:
          "Maelezo ya kuwasilisha kwa watumiaji: {{count}}",
        manualInvitationOption__description:
          "Wateja wanaweza tu kutumwa kwa manually kwa shirika.",
        manualInvitationOption__label: "Hakuna usajili wa automatic",
        subtitle:
          "Kuchagua jinsi watumiaji kutoka kwa tovuti hii wanaweza kuunganisha shirika.",
      },
      start: {
        headerTitle__danger: "Hatari ya",
        headerTitle__enrollment: "Chaguo ya kujiandikisha",
      },
      subtitle:
        "ya Domain {{domain}} sasa imekuwa ikitegemea. kuendelea na kuchagua njia ya kujiandikisha.",
      title: "Upyaji {{domain}}",
    },
    verifyDomainPage: {
      formSubtitle:
        "Weka msimbo wa uthibitishaji uliotumwa kwenye barua pepe yako",
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle:
        "ya Domain {{domainName}} Inahitaji kuwasilishwa kwa njia ya barua pepe.",
      subtitleVerificationCodeScreen:
        "Kodi ya uhakika ilitolewa kwa {{emailAddress}}Kuingia code kwa kuendelea.",
      title: "Utafiti wa Domain",
    },
  },
  organizationSwitcher: {
    accountListLabel: "orodha ya akaunti zote",
    action__closeOrganizationSwitcher: "Mkutano wa Ushirika wa Uingereza",
    action__createOrganization: "Kuunda shirika",
    action__invitationAccept: "Kuunganisha",
    action__manageOrganization: "Dhibiti",
    action__openOrganizationSwitcher: "Mkutano wa Switcher",
    action__suggestionsAccept: "Maombi ya kuingia",
    membershipListLabel: "orodha ya washiriki wote wa shirika",
    notSelected: "Hakuna shirika la kuchaguliwa",
    personalWorkspace: "Akaunti ya kibinafsi",
    suggestionsAcceptedLabel: "Mwisho wa kukubali",
  },
  paginationButton__next: "Inayofuata",
  paginationButton__previous: "Iliyotangulia",
  paginationRowText__displaying: "Kuonyesha",
  paginationRowText__of: "kati ya",
  reverification: {
    alternativeMethods: {
      actionLink: "Pata msaada",
      actionText: "Huna njia yoyote kati ya hizi?",
      blockButton__backupCode: "Tumia msimbo wa akiba",
      blockButton__emailCode: "Tuma msimbo kwa {{identifier}}",
      blockButton__passkey: "Kutumia Passkey yako",
      blockButton__password: "Kuanza kwa password yako",
      blockButton__phoneCode: "Tuma msimbo wa SMS kwa {{identifier}}",
      blockButton__totp: "Tumia programu yako ya uthibitishaji",
      getHelp: {
        blockButton__emailSupport: "Msaada wa Email",
        content:
          "Ikiwa una matatizo ya kuangalia akaunti yako, barua pepe na tutakuwa na kazi na wewe kurejesha upatikanaji mara moja iwezekanavyo.",
        title: "Pata msaada",
      },
      subtitle: "Unaweza kutumia moja ya njia hizi kwa ajili ya uhakika.",
      title: "Tumia njia nyingine",
    },
    backupCodeMfa: {
      subtitle:
        "Kuingia code ya backup ambayo unapata wakati wa kuanzisha uhakika wa hatua mbili",
      title: "Weka msimbo wa akiba",
    },
    emailCode: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Kuingia code iliyotolewa kwenye barua pepe yako ili kuendelea",
      title: "Utafiti wa lazima",
    },
    noAvailableMethods: {
      message:
        "Hakuna uwezo wa kutafuta.Hakuna sababu ya kutafiti sahihi ya kutafakari",
      subtitle: "Hatua ya kutokea",
      title: "Hakuna uwezo wa kuangalia akaunti yako",
    },
    passkey: {
      blockButton__passkey: "Kutumia Passkey yako",
      subtitle:
        "Kutumia passkey yako kutafakari kimya yako. vifaa yako inaweza kuomba maonyesho yako ya nyuma, uso, au kizuizi ya screen.",
      title: "Kutumia Passkey yako",
    },
    passkeyMfa: {
      blockButton__passkey: "Kutumia Passkey yako",
      subtitle:
        "Kutumia passkey yako kutafakari kimya yako. vifaa yako inaweza kuomba maonyesho yako ya nyuma, uso, au kizuizi ya screen.",
      title: "Utafiti wa lazima",
    },
    password: {
      actionLink: "Tumia njia nyingine",
      subtitle: "Kuingia password yako ya sasa ili kuendelea",
      title: "Utafiti wa lazima",
    },
    passwordCompromised: {
      subtitle__saveNewPassword:
        "Barua pepe yako ya sasa haiwezi kutumika tena. kujua ni wewe kuokoa barua pepi yako mpya.",
      title: "Msimbo wa kupakua",
    },
    passwordPwned: {
      subtitle__saveNewPassword:
        "Barua pepe yako ya sasa ilitokea katika uvunjaji wa data. Kujua ni wewe kuokoa barua pepi yako mpya.",
      title: "Msimbo wa kupakua",
    },
    phoneCode: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Kuingia code iliyotolewa kwenye simu yako ili kuendelea",
      title: "Utafiti wa lazima",
    },
    phoneCodeMfa: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Kuingia code iliyotolewa kwenye simu yako ili kuendelea",
      title: "Utafiti wa lazima",
    },
    resetPassword: {
      formButtonPrimary: "Endelea",
      title: "Weka nenosiri jipya",
    },
    resetPasswordAlternativeMethods: {
      blockButton__resetPassword: "Kutoa tena password yako",
      label__alternativeMethods: "au, kuangalia kwa njia nyingine",
    },
    resetPasswordCode: {
      formTitle: "Msimbo wa kuweka nenosiri upya",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle__saveNewPassword_email:
        "Kuingia code iliyotolewa kwenye anwani yako ya barua pepe ili kuokoa password yako mpya",
      subtitle__saveNewPassword_phone:
        "Kuingia code iliyotolewa kwenye simu yako ili kuokoa password yako mpya",
      title__saveNewPassword_email: "Angalia barua pepe yako",
      title__saveNewPassword_phone: "Angalia simu yako",
    },
    totpMfa: {
      formTitle: "Msimbo wa uthibitishaji",
      subtitle:
        "Kuingia code iliyotengenezwa na app yako ya uhakika ili kuendelea",
      title: "Utafiti wa lazima",
    },
  },
  searchInput: {
    action__clear: "Utafiti wa wazi",
  },
  signIn: {
    accountSwitcher: {
      action__addAccount: "Kuongeza akaunti",
      action__signOutAll: "Kuingia kwenye akaunti zote",
      subtitle: "Tumia akaunti ambayo unataka kuendelea.",
      title: "Kuchagua akaunti ya",
    },
    alternativeMethods: {
      actionLink: "Pata msaada",
      actionText: "Huna njia yoyote kati ya hizi?",
      blockButton__backupCode: "Tumia msimbo wa akiba",
      blockButton__emailCode: "Tuma msimbo kwa {{identifier}}",
      blockButton__emailLink: "Tuma kiungo kwa {{identifier}}",
      blockButton__passkey: "Ingia kwa ufunguo wako",
      blockButton__password: "Ingia kwa nenosiri",
      blockButton__phoneCode: "Tuma msimbo wa SMS kwa {{identifier}}",
      blockButton__totp: "Tumia programu yako ya uthibitishaji",
      getHelp: {
        blockButton__emailSupport: "Msaada wa Email",
        content:
          "Ikiwa una matatizo ya kujiandikisha kwenye akaunti yako, tafadhali barua pepe na tutakuwa na kazi na wewe kurejesha upatikanaji mara moja iwezekanavyo.",
        title: "Pata msaada",
      },
      subtitle: "Una tatizo? Tumia mojawapo ya njia hizi kuingia.",
      title: "Tumia njia nyingine",
    },
    alternativePhoneCodeProvider: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Angalia kwa ajili yako {{provider}}",
    },
    backupCodeMfa: {
      subtitle:
        "Tumia msimbo wa akiba uliopokea ulipoweka uthibitishaji wa hatua mbili.",
      title: "Weka msimbo wa akiba",
    },
    emailCode: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Angalia barua pepe yako",
    },
    emailCodeMfa: {
      formTitle: "Angalia barua pepe yako",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Angalia barua pepe yako",
    },
    emailLink: {
      clientMismatch: {
        subtitle:
          "Ili kuendelea, kufungua kiungo cha uhakika kwenye kifaa na browser kutoka ambayo umeanza kuingia",
        title: "Kiungo cha uhakika ni haiwezekani kwa kifaa hiki",
      },
      expired: {
        subtitle: "Kuanzisha kwenye tab ya awali ili kuendelea.",
        title: "Mawasiliano ya kuangalia hii imefungwa",
      },
      failed: {
        subtitle: "Kuanzisha kwenye tab ya awali ili kuendelea.",
        title: "Mawasiliano ya kuangalia ni haiwezekani",
      },
      formSubtitle:
        "Kutumia kiungo cha uhakika iliyotolewa kwenye barua pepe yako",
      formTitle: "Kiungo cha Utafiti",
      loading: {
        subtitle: "Utahitaji kurejesha kwa muda mfupi",
        title: "Kuandika kwa ...",
      },
      resendButton: "Hakuna link ya kuwasiliana?",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Angalia barua pepe yako",
      unusedTab: {
        title: "Unaweza kuacha tab hii",
      },
      verified: {
        subtitle: "Utahitaji kurejesha kwa muda mfupi",
        title: "Mkataba wa mafanikio ya kuandaliwa",
      },
      verifiedSwitchTab: {
        subtitle: "Kuanza kwenye tab ya awali kwa kuendelea",
        subtitleNewTab:
          "Kuanza kwenye tab iliyopungua kwa mara ya kwanza ili kuendelea",
        titleNewTab: "Kuingia kwenye tab nyingine",
      },
      verifiedTransferable: {
        subtitle: "Kuanza kwenye tab ya awali kwa kuendelea",
        title: "Maelezo ya kuangalia",
      },
    },
    emailLinkMfa: {
      formSubtitle:
        "Kutumia kiungo cha uhakika iliyotolewa kwenye barua pepe yako",
      resendButton: "Hakuna link ya kuwasiliana?",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Angalia barua pepe yako",
    },
    enterpriseConnections: {
      subtitle: "Kutoa akaunti ya kampuni ili kuendelea.",
      title: "Kuchagua akaunti ya",
    },
    enterpriseSSO: {
      formButtonPrimary: "Kuanza kwa SSO",
    },
    forgotPassword: {
      formTitle: "Msimbo wa kuweka nenosiri upya",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "ili kuweka nenosiri lako upya",
      subtitle_email: "Kwanza, weka msimbo uliotumwa kwa barua pepe",
      subtitle_phone: "Kwanza, weka msimbo uliotumwa kwa simu yako",
      title: "Weka nenosiri upya",
    },
    forgotPasswordAlternativeMethods: {
      blockButton__resetPassword: "Kutoa tena password yako",
      label__alternativeMethods: "au kuingia kwa njia nyingine",
      title: "Ukiwa na password?",
    },
    newDeviceVerificationNotice:
      "Unajiandikisha kutoka kwa kifaa mpya. tunataka uhakika ili kuhifadhi akaunti yako salama.",
    noAvailableMethods: {
      message: "Hakuna uwezo wa kuingia.Hakuna sababu ya uhakika.",
      subtitle: "Hatua ya kutokea",
      title: "Hakuna uwezo wa kuandika",
    },
    passkey: {
      subtitle:
        "Kutumia passkey yako kuonyesha wewe. vifaa yako inaweza kuomba kwa maonyesho yako ya nyuma, uso au kizuizi ya screen.",
      title: "Kutumia Passkey yako",
    },
    passkeyMfa: {
      subtitle:
        "Kutumia passkey yako kuonyesha wewe. vifaa yako inaweza kuomba kwa maonyesho yako ya nyuma, uso au kizuizi ya screen.",
      title: "Kutumia Passkey yako",
    },
    password: {
      actionLink: "Tumia njia nyingine",
      subtitle: "Weka nenosiri la akaunti yako",
      title: "Weka nenosiri lako",
    },
    passwordCompromised: {
      title: "Msimbo wa kupakua",
    },
    passwordPwned: {
      title: "Msimbo wa kupakua",
    },
    passwordUntrusted: {
      title: "Usalama wa kuaminika",
    },
    phoneCode: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Angalia simu yako",
    },
    phoneCodeMfa: {
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Ili kuendelea weka msimbo uliotumwa kwa simu yako",
      title: "Angalia simu yako",
    },
    protectCheck: {
      loading: "Kuendesha...",
      referenceLabel: "Maoni ya",
      restartButton: "kuanza kwa",
      retryButton: "Jaribu tena",
      subtitle: "Tafadhali angalia mpaka tunakujali maombi yako.",
      title: "Kuangalia maombi yako",
    },
    resetPassword: {
      formButtonPrimary: "Weka nenosiri upya",
      requiredMessage: "Kwa usalama wako, unahitaji kuweka nenosiri jipya.",
      successMessage:
        "Nenosiri limebadilishwa. Subiri kidogo uingizwe kwenye akaunti.",
      title: "Weka nenosiri jipya",
    },
    resetPasswordMfa: {
      detailsLabel:
        "Tunahitaji kuangalia utambulisho wako kabla ya kurejesha password yako.",
    },
    ssoBypass: {
      actionLink: "Je, unaweza kutumia SSO?",
      code: {
        resendButton: "Hukupokea msimbo? Tuma tena",
        subtitle: "ili kuendelea kwenye {{applicationName}}",
        title: "Angalia barua pepe yako",
      },
      notice:
        "Usajili wako unahitaji moja ya kuandika. kuendelea bila kurekodi.",
    },
    start: {
      actionLink: "Jisajili",
      actionLink__join_waitlist: "Kuingia kwenye orodha ya wafuasi",
      actionLink__use_email: "Tumia barua pepe",
      actionLink__use_email_username: "Tumia barua pepe au jina la mtumiaji",
      actionLink__use_passkey: "Tumia ufunguo wa kuingia",
      actionLink__use_phone: "Tumia simu",
      actionLink__use_username: "Tumia jina la mtumiaji",
      actionText: "Huna akaunti?",
      actionText__join_waitlist: "Unahitaji kufikia mapema?",
      alternativePhoneCodeProvider: {
        actionLink: "Tumia njia nyingine",
        label: "{{provider}} Idadi ya simu",
        subtitle:
          "Kutoa idadi ya simu yako ili kupata code ya kuthibitisha {{provider}}.",
        title: "Kutoa kwa {{applicationName}} na {{provider}}",
      },
      subtitle: "Karibu tena! Ingia ili kuendelea",
      title: "Ingia kwenye {{applicationName}}",
      titleCombined: "Endelea kwenye {{applicationName}}",
    },
    totpMfa: {
      formTitle: "Msimbo wa uthibitishaji",
      subtitle:
        "Ili kuendelea, weka msimbo kutoka kwenye programu yako ya uthibitishaji",
      title: "Uthibitishaji wa hatua mbili",
    },
    web3Solana: {
      subtitle: "Chagua kadi ya chini ili kuingia",
      title: "Kuingia kwa Solana",
    },
  },
  signInEnterPasswordTitle: "Weka nenosiri lako",
  signUp: {
    alternativePhoneCodeProvider: {
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Kuingia code ya uhakika iliyotolewa kwa yako {{provider}}",
      title: "Tafadhali uhakika wako {{provider}}",
    },
    continue: {
      actionLink: "Ingia",
      actionText: "Tayari una akaunti?",
      subtitle: "Tafadhali kujaza maelezo mengine ya kuendelea.",
      title: "Kuanzishwa katika maeneo yanayopatikana",
    },
    emailCode: {
      formSubtitle:
        "Weka msimbo wa uthibitishaji uliotumwa kwenye barua pepe yako",
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Weka msimbo wa uthibitishaji uliotumwa kwa barua pepe",
      title: "Thibitisha barua pepe yako",
    },
    emailLink: {
      clientMismatch: {
        subtitle:
          "Ili kuendelea, kufungua kiungo cha uhakika kwenye kifaa na browser kutoka ambayo umeanza kuingia",
        title: "Kiungo cha uhakika ni haiwezekani kwa kifaa hiki",
      },
      formSubtitle:
        "Kutumia kiungo cha uhakika iliyotolewa kwenye anwani yako ya barua pepe",
      formTitle: "Kiungo cha Utafiti",
      loading: {
        title: "Kuandika kwa ...",
      },
      resendButton: "Hakuna link ya kuwasiliana?",
      subtitle: "ili kuendelea kwenye {{applicationName}}",
      title: "Thibitisha barua pepe yako",
      verified: {
        title: "Mkataba wa mafanikio ya kuandaliwa",
      },
      verifiedSwitchTab: {
        subtitle:
          "Kuanza kwenye tab iliyopungua kwa mara ya kwanza ili kuendelea",
        subtitleNewTab: "Kuanza kwenye tab ya awali kwa kuendelea",
        title: "Maelezo ya mawasiliano ya mafanikio",
      },
    },
    enterpriseConnections: {
      subtitle: "Kutoa akaunti ya kampuni ili kuendelea.",
      title: "Kuchagua akaunti ya",
    },
    legalConsent: {
      checkbox: {
        label__onlyPrivacyPolicy:
          'Nadhani ni pamoja na {{ privacyPolicyLink || link("Privacy Policy") }}',
        label__onlyTermsOfService:
          'Nadhani ni pamoja na {{ termsOfServiceLink || link("Terms of Service") }}',
        label__termsOfServiceAndPrivacyPolicy:
          'Nadhani ni pamoja na {{ termsOfServiceLink || link("Terms of Service") }} na {{ privacyPolicyLink || link("Privacy Policy") }}',
      },
      continue: {
        subtitle: "Tafadhali kusoma na kukubali masharti ya kuendelea",
        title: "Mkataba wa kisheria",
      },
    },
    phoneCode: {
      formSubtitle:
        "Kuingia code ya kuthibitisha iliyoandaliwa kwenye namba yako ya simu",
      formTitle: "Msimbo wa uthibitishaji",
      resendButton: "Hukupokea msimbo? Tuma tena",
      subtitle: "Kuingia code ya kuthibitisha iliyoandaliwa kwenye simu yako",
      title: "Thibitisha simu yako",
    },
    protectCheck: {
      loading: "Kuendesha...",
      referenceLabel: "Maoni ya",
      restartButton: "kuanza kwa",
      retryButton: "Jaribu tena",
      subtitle: "Tafadhali angalia mpaka tunakujali maombi yako.",
      title: "Kuangalia maombi yako",
    },
    restrictedAccess: {
      actionLink: "Ingia",
      actionText: "Tayari una akaunti?",
      blockButton__emailSupport: "Msaada wa Email",
      blockButton__joinWaitlist: "Kuingia kwenye orodha ya wafuasi",
      subtitle:
        "Kama unafikiri unapaswa kutumia njia hiyo, tafadhali wasiliana nawe.",
      subtitleWaitlist:
        "Ishara zimelemaa kwa sasa. Ili kuwa wa kwanza kujua wakati tunapozindua, jiunge na mhudumu.",
      title: "Ufikiaji wa chini",
    },
    start: {
      actionLink: "Ingia",
      actionLink__use_email: "Tumia barua pepe badala yake",
      actionLink__use_phone: "Tumia simu badala yake",
      actionText: "Tayari una akaunti?",
      alternativePhoneCodeProvider: {
        actionLink: "Tumia njia nyingine",
        label: "{{provider}} Idadi ya simu",
        subtitle:
          "Kutoa idadi ya simu yako ili kupata code ya kuthibitisha {{provider}}.",
        title: "Kuandika kwa {{applicationName}} na {{provider}}",
      },
      subtitle: "Karibu! Jaza taarifa zako ili kuanza.",
      subtitleCombined: "Karibu! Jaza taarifa zako ili kuanza.",
      title: "Fungua akaunti yako",
      titleCombined: "Fungua akaunti yako",
    },
    web3Solana: {
      subtitle: "Chagua mali ya chini ili kuingia",
      title: "Kuingia kwa Solana",
    },
  },
  socialButtonsBlockButton: "Endelea kwa {{provider|titleize}}",
  socialButtonsBlockButtonManyInView: "{{provider|titleize}}",
  taskChooseOrganization: {
    alerts: {
      organizationAlreadyExists:
        "ya kampuni ya kuingia katika kampuni ya kampuni ({{organizationName}}(Kwa maana ya {{organizationDomain}}Kuingia kwa ajili ya mahojiano.",
    },
    chooseOrganization: {
      action__createOrganization: "Kuunda shirika mpya",
      action__invitationAccept: "Kuunganisha",
      action__suggestionsAccept: "Maombi ya kuingia",
      subtitle: "Kuingia katika shirika la sasa au kujenga shirika mpya",
      subtitle__createOrganizationDisabled: "Kuunganisha kwa shirika la sasa",
      suggestionsAcceptedLabel: "Mwisho wa kukubali",
      title: "Kuchagua shirika",
    },
    createOrganization: {
      formButtonReset: "Ghairi",
      formButtonSubmit: "Endelea",
      formFieldInputPlaceholder__name: "Ushirikiano wangu",
      formFieldInputPlaceholder__slug: "Mkutano wa",
      formFieldLabel__name: "Jina",
      formFieldLabel__slug: "Mwisho wa",
      subtitle: "Kuingia maelezo yako ya shirika ili kuendelea",
      title: "Kuweka shirika yako",
    },
    organizationCreationDisabled: {
      subtitle:
        "Tafadhali kuwasiliana na admin yako ya shirika kwa ajili ya mahojiano.",
      title: "Unapaswa kuwa mshiriki wa shirika",
    },
    signOut: {
      actionLink: "Ondoka",
      actionText: "imeandikwa katika {{identifier}}",
    },
  },
  taskResetPassword: {
    formButtonPrimary: "Weka nenosiri upya",
    signOut: {
      actionLink: "Ondoka",
      actionText: "imeandikwa katika {{identifier}}",
    },
    subtitle: "Akaunti yako inahitaji password mpya kabla ya unaweza kuendelea",
    title: "Kutoa tena password yako",
  },
  taskSetupMfa: {
    badge: "Utafiti wa hatua mbili",
    signOut: {
      actionLink: "Ondoka",
      actionText: "imeandikwa katika {{identifier}}",
    },
    smsCode: {
      addPhone: {
        formButtonPrimary: "Endelea",
        infoText:
          "ujumbe wa maandishi ambayo ina code ya kuthibitisha itatuma kwa idadi hii ya simu. ujumbe na data faida inaweza kutumika.",
      },
      addPhoneNumber: "Kuongeza idadi ya simu",
      cancel: "Ghairi",
      subtitle:
        "Chagua idadi ya simu unataka kutumia kwa SMS code hatua mbili uhakika",
      success: {
        finishButton: "Endelea",
        message1:
          "Hatua mbili ya uhakika sasa inapatikana. Wakati wa kujiandikisha, utakuwa na haja ya kuingia code ya uhasibu iliyoandaliwa kwa idadi hii ya simu kama hatua ya ziada.",
        message2:
          "Kuhifadhi mifumo ya backup na kuhifadhi yao mahali salama. Ikiwa unapata upatikanaji wa kifaa chako cha uhakika, unaweza kutumia mifumo za backup kuingia.",
        title: "Utafiti wa SMS wa kutosha",
      },
      title: "Kuongeza SMS code uhakika",
      verifyPhone: {
        formButtonPrimary: "Endelea",
        formTitle: "Msimbo wa uthibitishaji",
        resendButton: "Hukupokea msimbo? Tuma tena",
        subtitle: "Kuingia code ya uhakika iliyoandaliwa kwa",
        title: "Tafadhali uhakika idadi ya simu yako",
      },
    },
    start: {
      methodSelection: {
        phoneCode: "Msimbo wa SMS",
        totp: "Maombi ya Usalama",
      },
      subtitle:
        "Uamuzi wa njia gani unataka kulinda akaunti yako na kiwango cha usalama cha ziada",
      title: "Weka uthibitishaji wa hatua mbili",
    },
    totpCode: {
      addAuthenticatorApp: {
        buttonAbleToScan__nonPrimary: "Kwa mfano, kuangalia code ya QR",
        buttonUnableToScan__nonPrimary: "Je, unaweza kuandika code ya QR?",
        formButtonPrimary: "Endelea",
        formButtonReset: "Ghairi",
        infoText__ableToScan:
          "Kuweka njia mpya ya kujiandikisha katika app yako ya uhakika na kutazama code ya QR inayofuata ili kuunganisha akaunti yako.",
        infoText__unableToScan:
          "Kuweka njia mpya ya kujiandikisha katika uhakika wako na kuingia Nyenzo iliyotolewa chini.",
        inputLabel__unableToScan1:
          "Uhakika kwamba password ya msingi ya wakati au ya mara moja ni inapatikana, kisha mwisho kuunganisha akaunti yako.",
        qrCodeLabel: "Mchakato wa kurekebisha QR code",
      },
      success: {
        finishButton: "Endelea",
        message1:
          "Utafiti wa hatua mbili sasa inapatikana. Wakati wa kujiandikisha, utahitaji kuingia code ya utafiti kutoka kwa uhakika huu kama hatua ya ziada.",
        message2:
          "Kuhifadhi mifumo ya backup na kuhifadhi yao mahali salama. Ikiwa unapata upatikanaji wa kifaa chako cha uhakika, unaweza kutumia mifumo za backup kuingia.",
        title: "Utafiti wa maombi ya kuwezesha",
      },
      title: "Kuongeza maombi ya uhakika",
      verifyTotp: {
        formButtonPrimary: "Endelea",
        formButtonReset: "Ghairi",
        formTitle: "Msimbo wa uthibitishaji",
        subtitle: "Kuingia code ya uhakika iliyotengenezwa na uhakiki wako",
        title: "Kuongeza maombi ya uhakika",
      },
    },
  },
  unstable__errors: {
    action_blocked:
      "Tafadhali jaribu tena baadaye au uwasiliane na utegemezo huo ikiwa bado unaendelea.",
    already_a_member_in_organization:
      "{{email}} Kwa sasa ni mwanachama wa shirika hilo.",
    api_key_name_already_exists: "Neno la API ya msingi tayari imewekwa.",
    api_key_usage_exceeded:
      "Unaweza kuondoa kiwango cha matumizi yako kwa upgrade kwa mpango wa kulipwa.",
    avatar_file_size_exceeded:
      "Kiwango cha faili cha juu cha 10MB. Tafadhali kuchagua faili ndogo.",
    avatar_file_type_invalid:
      "Faili ya aina haijulikani. tafadhali kuwasilisha picha ya JPG, PNG, GIF, au WEBP.",
    captcha_unavailable:
      "Kuingia kwa mafanikio kutokana na kutofautiana ya bot. Tafadhali kurejesha ukurasa ili kujaribu tena au kufikia nje ya msaada kwa msaada zaidi.",
    external_account_not_found:
      "Akaunti haijawahi kutokea. tafadhali kujiandikisha au jaribu kujiandikiza kwenye akaunti tofauti.",
    form_new_password_matches_current:
      "Barua pepe mpya haiwezi kuwa sawa na barua pepi ya sasa.",
    form_password_length_too_short:
      "Barua pepe yako ni shida ya muda mrefu. inapaswa kuwa na muda wa angalau 8 karatasi.",
    form_password_matches_identifier:
      "Barua pepe haiwezi kukabiliana na anwani yako ya barua pepi, idadi ya simu au jina la mtumiaji. Kwa usalama wa akaunti, tafadhali kutumia barua ya baridi tofauti.",
    form_password_not_strong_enough: "Barua pepe yako haija nguvu sana.",
    form_password_pwned:
      "Barua hii imekuwa ikitokea kama sehemu ya uvunjaji na haiwezi kutumika, tafadhali jaribu barua nyingine badala yake.",
    form_password_pwned__sign_in:
      "Barua hii imekuwa ikitokea kama sehemu ya uvunjaji na haiwezi kutumika, tafadhali kurudi barua yako.",
    form_password_untrusted__sign_in:
      "Barua pepe yako inaweza kuwa na hatari. Ili kulinda akaunti yako, tafadhali kuendelea na njia ya chaguzi. Una lazima kurekebisha barua pepi yako baada ya kurekodi.",
    form_username_invalid_length:
      "Jina la mtumiaji lazima iwe kati ya {{min_length}} na {{max_length}} ya watumishi wa muda mrefu.",
    form_username_needs_non_number_char:
      "Jina lako la mtumiaji lazima iwe na alama moja ya si ya idadi.",
    insufficient_seats_change_plan:
      "Shirika lako huna nafasi ya kutosha ili kuomba idadi ya wanachama. Tafadhali kubadilisha mpango ambao inaunga mkono idadi za wanachama unataka kuomba.",
    insufficient_seats_contact_support:
      "Shirika lako huna nafasi ya kutosha ya kuomba idadi ya wanachama. tafadhali kuwasiliana na msaada.",
    oauth_access_denied: "Hakuna kufikia akaunti yako.",
    organization_membership_quota_exceeded:
      "Unafikia kiwango cha washiriki wako wa shirika, ikiwa ni pamoja na mahojiano ya ajabu.",
    organization_not_found_or_unauthorized:
      "Wewe si tena mshirika wa shirika hili. tafadhali kuchagua au kuunda mwingine.",
    organization_not_found_or_unauthorized_with_create_organization_disabled:
      "Wewe si tena mshirika wa shirika hili. tafadhali kuchagua mwingine.",
    passkey_already_exists:
      "Mchakato wa passkey tayari imeandikwa na kifaa hiki.",
    passkey_not_supported: "Passkeys haitazama kwenye kifaa hiki.",
    passkey_pa_not_supported:
      "Usajili inahitaji uhakika wa jukwaa lakini vifaa haina msaada.",
    passkey_registration_cancelled:
      "Usalama wa Passkey iliangamishwa au kuja kwa muda.",
    passkey_retrieval_cancelled:
      "Utafiti wa Passkey ulikuwa unakutolewa au kuja kwa muda.",
    passwordComplexity: {
      maximumLength: "Ni chini kuliko {{length}} wahusika",
      minimumLength: "{{length}} au zaidi ya watazamaji",
      requireLowercase: "Msimamo wa chini",
      requireNumbers: "Idadi ya",
      requireSpecialCharacter: "Hizi ni tabia maalum",
      requireUppercase: "Msimamo wa juu",
      sentencePrefix: "Barua pepe yako lazima iwe pamoja",
    },
    password_confirmation_attempt_remaining:
      "Ujumbe wa password unafanya kazi.Mimi na 1 jaribu kuishi.",
    password_confirmation_attempts_remaining:
      "Katika maneno ya siri yaliyo sahihi. {{remainingAttempts}} Jaribu kubaki.",
    password_confirmation_session_ended:
      "Sisi imekamilika kwa sababu umefikia kiwango cha jaribio la kukubali password. akaunti yako ni kufungwa. tafadhali wasiliana na msaada ili kufunguliwa.",
    protect_check_execution_failed:
      "Hakuna uhakika wa kutafuta, tafadhali kujaribu tena.",
    protect_check_invalid_script:
      "Hakuna uwezo wa kuhamisha uhakika. tafadhali kuwasiliana na msaada ikiwa hii inafanya kazi.",
    protect_check_invalid_sdk_url:
      "Hakuna uwezo wa kuanza. tafadhali wasiliana na msaada.",
    protect_check_required:
      "Hii in-in inahitaji hatua ya kuongeza ya uhakika ambayo haiwezi kuonyesha hapa. tafadhali jaribu tena au kutumia njia tofauti ya in-ing.",
    protect_check_script_load_failed:
      "Hakuna uwezo wa kuhamisha uhakika. Hii inaweza kutokea kutokana na tatizo la mtandao au Sera ya Usalama wa Maudhui ambayo inachukua script ya uhakikisho. Tafadhali jaribu tena au kuwasiliana na msaada.",
    protect_check_timed_out:
      "Utafiti haikujafanyika kwa muda, tafadhali jaribu tena.",
    protect_check_unsupported_environment:
      "Utafiti haijulikani katika mazingira haya. tafadhali kuendelea katika browser ya kawaida au msaada wa mawasiliano.",
    signup_rate_limit_exceeded:
      "Kuna maswali mengi sana, tafadhali jaribu tena kwa muda mfupi.",
    something_went_wrong:
      "Kuna kitu kingine kutokuwa na makosa. tafadhali jaribu tena.",
    sso_bypass_domain_not_served:
      "Mshiriki huu hauwezi kuongezwa kwa sababu anwani ya barua pepe yao haitumiki kwa njia ya uhusiano.",
    ticket_expired_code:
      "Link hii imekamilika. tafadhali kuanza tena au kuomba link mpya.",
    ticket_invalid_code:
      "Link hii haijawahi kutumiwa au tayari imewekwa. tafadhali kuanza tena au tafadhari link mpya.",
    too_many_requests:
      "Kuna maswali mengi sana, tafadhali jaribu tena kwa muda mfupi.",
    too_many_unverified_identifications:
      "Kuanzisha anwani ya barua pepe, idadi ya simu, au kifedha unahitaji tena, au kuacha dakika chache kwa ajili ya ufumbuzi wa passkey sifa, kisha jaribu tena.",
    web3_missing_identifier:
      "Utaji wa Web3 Wallet haiwezi kupata. tafadhali kurusha moja kwa kuendelea.",
    web3_signature_request_rejected:
      "Usiwe na kukataa maombi ya kuandika. tafadhali jaribu tena.",
    web3_solana_signature_generation_failed:
      "Hatua ilitokea wakati wa kuunda maonyesho. tafadhali jaribu tena kuendelea.",
    zxcvbn: {
      couldBeStronger:
        "password yako inafanya kazi, lakini inaweza kuwa nguvu zaidi. jaribu kuongeza karatasi zaidi.",
      goodPassword: "Barua pepe yako inafaa kwa mahitaji yote yanayohitajika.",
      notEnough: "Barua pepe yako haija nguvu sana.",
      suggestions: {
        allUppercase: "Kuanzisha baadhi, lakini si kila barua.",
        anotherWord: "Kuongeza maneno zaidi ambayo ni rahisi.",
        associatedYears: "Usiwe na miaka ambayo ni pamoja na wewe.",
        capitalization: "Kuweka zaidi kuliko barua ya kwanza.",
        dates: "Kuepuka tarehe na miaka ambayo ni pamoja na wewe.",
        l33t: "Kuepuka mabadiliko ya maandishi ya kutabiri kama '@' kwa 'a'.",
        longerKeyboardPattern:
          "Kunywa mifano ya kiwango cha muda mrefu na kubadili mwelekeo wa maandishi mara nyingi.",
        noNeed:
          "Unaweza kuunda password yenye nguvu bila kutumia ishara, idadi, au barua ya juu.",
        pwned:
          "Ikiwa unatumia password hii mahali pengine, unapaswa kubadilisha.",
        recentYears: "Kuepuka miaka ya hivi karibuni.",
        repeated: "Kuepuka maneno na maneno ya mara kwa mara.",
        reverseWords: "Kuepuka kuondoa maneno ya kawaida.",
        sequences: "Kuepuka maudhui ya kawaida ya tabia.",
        useWords: "Kunywa maneno mengi, lakini kuepuka maneno ya kawaida.",
      },
      warnings: {
        common: "Hii ni password ya kawaida.",
        commonNames: "Majina ya kawaida na majina ya juu ni rahisi kufikiri.",
        dates: "Siku ni rahisi kufikiri.",
        extendedRepeat:
          'Mchakato wa kawaida wa tabia kama "abcabcabc" ni rahisi kufikiri.',
        keyPattern: "Mchakato wa nyenzo za nyenzo ni rahisi kufikiri.",
        namesByThemselves:
          "Majina ya pekee au majina ya chini ni rahisi kufikiri.",
        pwned: "Barua pepe yako ilifungwa na uvunjaji wa data kwenye mtandao.",
        recentYears: "Mnamo miaka ya hivi karibuni ni rahisi kufikiri.",
        sequences:
          'Mchakato wa kawaida wa tabia kama "abc" ni rahisi kufikiri.',
        similarToCommon: "Hii ni sawa na password inayotumiwa kwa kawaida.",
        simpleRepeat: 'Maelezo ya mara kwa mara kama "aaa" ni rahisi kufikiri.',
        straightRow:
          "Mfululizo wa nyenzo kwenye kiwango cha juu cha chombo cha chako ni rahisi kufikiri.",
        topHundred: "Hii ni password ambayo hutumiwa mara nyingi.",
        topTen: "Hii ni password inayotumiwa sana.",
        userInputs: "Hakuna data yoyote ya kibinafsi au ya ukurasa.",
        wordByItself: "Maneno ya pekee ni rahisi kufikiri.",
      },
    },
  },
  userButton: {
    action__addAccount: "Kuongeza akaunti",
    action__closeUserMenu: "Mkutano wa mtumiaji wa karibu",
    action__manageAccount: "Dhibiti akaunti",
    action__openUserMenu: "Mkutano wa mtumiaji",
    action__signOut: "Ondoka",
    action__signOutAll: "Kuingia kwenye akaunti zote",
    label__accountActions: "Maandamano ya akaunti",
    label__activeSessions: "Mkutano wa Aktifika",
    label__userButtonPopover: "Paneli ya Akaunti",
  },
  userProfile: {
    apiKeysPage: {
      title: "Mchezo wa moto",
    },
    backupCodePage: {
      actionLabel__copied: "Walipigwa Vita!",
      actionLabel__copy: "Kutoa kila kitu",
      actionLabel__download: "Tumia kwa .txt",
      actionLabel__print: "Msimamo wa",
      infoText1: "Msimbo wa backup itawezekana kwa akaunti hii.",
      infoText2:
        "Kuhifadhi nyaraka za backup salama na kuhifadhi yao salama. Unaweza kurejesha nyaraka ya backup ikiwa unafikiri kuwa zimekuwa na hatari.",
      subtitle__codelist:
        "Kisha, kuhifadhi yao kwa usalama na kuhifadhia siri.",
      successMessage:
        "Kodi ya backup sasa inapatikana. Unaweza kutumia moja ya hizi kujiandikisha kwenye akaunti yako, ikiwa unapata upatikanaji wa vifaa vya uhakika. Kila kodi inaweza kutumika mara moja tu.",
      successSubtitle:
        "Unaweza kutumia moja ya hizi kujiandikisha kwenye akaunti yako, ikiwa unapata upatikanaji wa kifaa chako cha uhakika.",
      title: "Kuongeza uhakika wa code ya backup",
      title__codelist: "Misimbo ya akiba",
    },
    billingPage: {
      accountCreditsSection: {
        title: "Kodi ya akaunti",
        viewHistory: "Angalia historia ya credit",
      },
      creditHistoryPage: {
        tableHeader__amount: "Idadi ya",
        tableHeader__date: "Tarehe ya",
        title: "Historia ya akaunti ya credit",
      },
      paymentHistorySection: {
        empty: "Hakuna historia ya malipo",
        notFound: "Utafiti wa malipo hauwezi kuja",
        tableHeader__amount: "Idadi ya",
        tableHeader__date: "Tarehe ya",
        tableHeader__status: "Hali",
      },
      paymentMethodsSection: {
        actionLabel__default: "Kuweka kwa default",
        actionLabel__remove: "Ondoa",
        add: "Kuongeza njia mpya ya malipo",
        addSubtitle: "Kuongeza njia mpya ya malipo kwenye akaunti yako.",
        cancelButton: "Ghairi",
        formButtonPrimary__add: "Kuongeza njia ya malipo",
        formButtonPrimary__pay: "Kutoa kwa {{amount}}",
        payWithTestCardButton: "Kazi ya kadi ya mazoezi",
        removeMethod: {
          messageLine1: "{{identifier}} itakuwa kuondolewa kutoka akaunti hii.",
          messageLine2:
            "Usiwezi tena kutumia chanzo hiki cha malipo na maombi yoyote ya mara kwa mara yanayohusiana na hilo haitakuwa na kazi.",
          successMessage: "{{paymentMethod}} imechukuliwa kutoka akaunti yako.",
          title: "Kuondoa njia ya malipo",
        },
        title: "Mtaalamu wa Kadi",
      },
      start: {
        headerTitle__payments: "Mipango ya",
        headerTitle__plans: "mipango ya",
        headerTitle__statements: "Maandamano",
        headerTitle__subscriptions: "Maandamano ya",
      },
      statementsSection: {
        empty: "Hakuna taarifa ya kuonyesha",
        itemCaption__paidForPlan: "Kutoa kwa {{plan}} {{period}} Mipango ya",
        itemCaption__payerCredit: "Uwekezaji wa akaunti ya kiwango cha",
        itemCaption__proratedCredit:
          "Msaada wa kufikia kwa matumizi ya sehemu ya mkataba wa awali",
        itemCaption__subscribedAndPaidForPlan:
          "kuwasilishwa na kulipwa kwa {{plan}} {{period}} Mipango ya",
        notFound: "Maoni ya kutokuwa na",
        tableHeader__amount: "Idadi ya",
        tableHeader__date: "Tarehe ya",
        title: "Maandamano",
        totalPaid: "Kila ya kulipwa",
      },
      subscriptionsListSection: {
        actionLabel__manageSubscription: "Dhibiti",
        actionLabel__newSubscription: "Kuingia kwenye mpango",
        actionLabel__switchPlan: "Mchakato wa Switch",
        overview: "Utazamo wa",
        tableHeader__edit: "Hariri",
        tableHeader__plan: "Mipango ya",
        tableHeader__startDate: "Tarehe ya kuanza",
        title: "Maandamano ya",
      },
      subscriptionsSection: {
        actionLabel__default: "Dhibiti",
      },
      switchPlansSection: {
        title: "Mchakato wa Switch",
      },
      title: "Kazi ya",
    },
    connectedAccountPage: {
      formHint: "Kuzuia mtoa huduma ili kuunganisha akaunti yako.",
      formHint__noAccounts: "Hakuna wauzaji wa akaunti za nje zilizopatikana.",
      removeResource: {
        messageLine1: "{{identifier}} itakuwa kuondolewa kutoka akaunti hii.",
        messageLine2:
          "Utaweza tena kutumia akaunti hii ya kuunganishwa na vipengele vyote vya kuunganisha hazitakuwa na kazi tena.",
        successMessage:
          "{{connectedAccount}} imechukuliwa kutoka akaunti yako.",
        title: "Kuondoa akaunti ya kuunganishwa",
      },
      socialButtonsBlockButton: "{{provider|titleize}}",
      successMessage: "Msaada wa huduma imeongezwa kwenye akaunti yako",
      title: "Kuongeza akaunti ya kuunganishwa",
    },
    deletePage: {
      actionDescription: 'Kila "Kutachukua akaunti" chini ya kuja.',
      confirm: "Futa akaunti",
      messageLine1:
        "Je, unajua kwamba unataka kuondoa akaunti yako? baadhi ya data zinazohusiana zinaweza kuhifadhiwa. ili kuomba kuondowa data kamili, tafadhali kuwasiliana na msaada.",
      messageLine2: "Hatua hii ni ya kawaida na isiyowezekana.",
      title: "Futa akaunti",
    },
    emailAddressPage: {
      emailCode: {
        formHint:
          "Mjumbe unaoelezewa code ya kuthibitisha itatuma kwenye anwani hii ya barua pepe.",
        formSubtitle:
          "Kuingia code ya uhakika iliyoandaliwa kwa {{identifier}}",
        formTitle: "Msimbo wa uthibitishaji",
        resendButton: "Hukupokea msimbo? Tuma tena",
        successMessage:
          "Maelezo ya Email {{identifier}} imewekwa kwenye akaunti yako.",
      },
      emailLink: {
        clientMismatch: {
          subtitle:
            "Ili kuangalia anwani hii ya barua pepe, kufungua kiungo kwenye kifaa na browser ambapo unataka",
        },
        formHint:
          "Maelezo ambayo ina link ya kuthibitisha itawasilishwa kwenye anwani hii ya barua pepe.",
        formSubtitle:
          "Kisha, click kwenye link ya uhakika katika barua pepe iliyotolewa kwa {{identifier}}",
        formTitle: "Kiungo cha Utafiti",
        resendButton: "Hakuna link ya kuwasiliana?",
        successMessage:
          "Maelezo ya Email {{identifier}} imewekwa kwenye akaunti yako.",
      },
      enterpriseSSOLink: {
        formButton: "Kisha, kwa kuingia",
        formSubtitle: "Kuanza kuingia kwa {{identifier}}",
      },
      formHint:
        "Unahitaji kuangalia barua pepe hii kabla ya kuingizwa kwenye akaunti yako.",
      removeResource: {
        messageLine1: "{{identifier}} itakuwa kuondolewa kutoka akaunti hii.",
        messageLine2:
          "Sasa hauwezi kuingia kwa kutumia anwani hii ya barua pepe.",
        successMessage: "{{emailAddress}} imechukuliwa kutoka akaunti yako.",
        title: "Kuondoa anwani ya barua pepe",
      },
      title: "Ongeza anwani ya barua pepe",
      verifyTitle: "Utafiti wa barua pepe",
    },
    formButtonPrimary__add: "kuongea kwa",
    formButtonPrimary__continue: "Endelea",
    formButtonPrimary__finish: "Mwisho wa",
    formButtonPrimary__remove: "Ondoa",
    formButtonPrimary__save: "Hifadhi",
    formButtonReset: "Ghairi",
    mfaPage: {
      formHint: "Chagua njia ya kuongeza.",
      title: "Ongeza uthibitishaji wa hatua mbili",
    },
    mfaPhoneCodePage: {
      backButton: "Kutoa idadi ya sasa",
      primaryButton__addPhoneNumber: "Kuongeza idadi ya simu",
      removeResource: {
        messageLine1:
          "{{identifier}} Siku ya kuingia, haitakuwa na kupokea codes ya kuangalia wakati wa kuingia.",
        messageLine2:
          "Akaunti yako inaweza kuwa haiwezekani. unataka kuendelea?",
        successMessage:
          "SMS code ya hatua mbili ya uhakika imechukuliwa kwa {{mfaPhoneCode}}",
        title: "Kuondoa uhakika wa hatua mbili",
      },
      subtitle__availablePhoneNumbers:
        "Kuzuia idadi ya simu ya sasa ili kujiandikisha kwa ajili ya SMS code hatua mbili uhakika au kuongeza mpya.",
      subtitle__unavailablePhoneNumbers:
        "Hakuna idadi ya simu inapatikana kuandika kwa ajili ya SMS code hatua mbili uhakika, tafadhali kuongeza mpya moja.",
      successMessage1:
        "Wakati wa kujiandikisha, utahitaji kuingia code ya kuthibitisha iliyoandaliwa kwa idadi hii ya simu kama hatua ya ziada.",
      successMessage2:
        "Kuhifadhi mifumo ya backup na kuhifadhi yao mahali salama. Ikiwa unapata upatikanaji wa kifaa chako cha uhakika, unaweza kutumia mifumo za backup kuingia.",
      successTitle: "Utafiti wa SMS wa kutosha",
      title: "Kuongeza SMS code uhakika",
    },
    mfaTOTPPage: {
      authenticatorApp: {
        buttonAbleToScan__nonPrimary: "Kwa mfano, kuangalia code ya QR",
        buttonUnableToScan__nonPrimary: "Je, unaweza kuandika code ya QR?",
        infoText__ableToScan:
          "Kuweka njia mpya ya kujiandikisha katika app yako ya uhakika na kutazama code ya QR inayofuata ili kuunganisha akaunti yako.",
        infoText__unableToScan:
          "Kuweka njia mpya ya kujiandikisha katika uhakika wako na kuingia Nyenzo iliyotolewa chini.",
        inputLabel__unableToScan1:
          "Uhakika kwamba password ya msingi ya wakati au ya mara moja ni inapatikana, kisha mwisho kuunganisha akaunti yako.",
        inputLabel__unableToScan2:
          "Alternatively, ikiwa uhakika wako unatumia URI TOTP, unaweza pia kurekodi URI kamili.",
        qrCodeLabel: "Mchakato wa kurekebisha QR code",
      },
      removeResource: {
        messageLine1:
          "Kodi ya uhakika kutoka kwa msimamo huu wa uhakikisho haitakuwa tayari kutumika wakati wa kuandika.",
        messageLine2:
          "Akaunti yako inaweza kuwa haiwezekani. unataka kuendelea?",
        successMessage:
          "Utafiti wa hatua mbili kupitia maombi ya uhakika imechukuliwa.",
        title: "Kuondoa uhakika wa hatua mbili",
      },
      successMessage:
        "Utafiti wa hatua mbili sasa inapatikana. Wakati wa kujiandikisha, utahitaji kuingia code ya utafiti kutoka kwa uhakika huu kama hatua ya ziada.",
      title: "Kuongeza maombi ya uhakika",
      verifySubtitle: "Kuingia code ya uhakika iliyotengenezwa na uhakiki wako",
      verifyTitle: "Msimbo wa uthibitishaji",
    },
    mobileButton__menu: "Mkutano wa Menu",
    navbar: {
      account: "Wasifu",
      apiKeys: "Mchezo wa moto",
      billing: "Kazi ya",
      description: "Utawala wa taarifa yako ya akaunti.",
      security: "Usalama",
      title: "Akaunti",
    },
    passkeyScreen: {
      removeResource: {
        messageLine1: "{{name}} itakuwa kuondolewa kutoka akaunti hii.",
        title: "Kuondoa Paskey",
      },
      subtitle__rename:
        "Unaweza kubadilisha jina la passkey ili kuwa rahisi kupata.",
      title__rename: "Msimamo wa Paska",
    },
    passwordPage: {
      checkboxInfoText__signOutOfOtherSessions:
        "Ni muhimu kuondoka kutoka kwa vifaa vingine vyote ambayo inaweza kuwa na kutumia password yako ya zamani.",
      readonly:
        "Barua pepe yako kwa sasa haiwezi kubadilishana kwa sababu unaweza kuingia tu kupitia uhusiano wa kampuni.",
      successMessage__set: "Barua pepe yako imeandikwa.",
      successMessage__signOutOfOtherSessions:
        "Kila kifaa kingine kilichotolewa.",
      successMessage__update: "Barua pepe yako imekuwa updated.",
      title__set: "Utawala wa password",
      title__update: "Badilisha nenosiri",
    },
    phoneNumberPage: {
      infoText:
        "ujumbe wa maandishi ambayo ina code ya kuthibitisha itatuma kwa idadi hii ya simu. ujumbe na data faida inaweza kutumika.",
      removeResource: {
        messageLine1: "{{identifier}} itakuwa kuondolewa kutoka akaunti hii.",
        messageLine2: "Sasa hauwezi kuingia kwa kutumia idadi hii ya simu.",
        successMessage: "{{phoneNumber}} imechukuliwa kutoka akaunti yako.",
        title: "Kupata idadi ya simu",
      },
      successMessage: "{{identifier}} imewekwa kwenye akaunti yako.",
      title: "Kuongeza idadi ya simu",
      verifySubtitle:
        "Kuingia code ya uhakika iliyoandaliwa kwa {{identifier}}",
      verifyTitle: "Utafiti wa simu",
    },
    plansPage: {
      title: "mipango ya",
    },
    profilePage: {
      fileDropAreaHint: "Kiwango cha juu cha 1:1, hadi 10MB.",
      imageFormDestructiveActionSubtitle: "Ondoa",
      imageFormSubtitle: "Utawala",
      imageFormTitle: "picha ya profile",
      readonly:
        "Taarifa yako ya profile imekamilishwa na uhusiano wa kampuni na haiwezi kubadilishana.",
      successMessage: "Profili yako imekuwa ikilinganishwa.",
      title: "Utafiti wa Profili",
    },
    start: {
      activeDevicesSection: {
        destructiveAction: "Kuingia kwenye kifaa",
        title: "Vifaa vinavyotumika",
      },
      connectedAccountsSection: {
        actionLabel__connectionFailed: "Kutoa kwa",
        actionLabel__reauthorize: "Hivyo sasa ni kwa",
        destructiveActionTitle: "Ondoa",
        primaryButton: "Kuunganisha akaunti",
        subtitle__disconnected: "Akaunti hii imekuwa kuanguka.",
        subtitle__reauthorize:
          "Matumizi ya maombi yanahitajika yamekamilishwa, na unaweza kuwa na kazi ndogo. tafadhali kuruhusu programu hii tena ili kuepuka matatizo yoyote",
        title: "Hesabu ya kuunganishwa",
      },
      dangerSection: {
        deleteAccountButton: "Futa akaunti",
        title: "Futa akaunti",
      },
      emailAddressesSection: {
        destructiveAction: "Kuondoa barua pepe",
        detailsAction__nonPrimary: "Kutoa kama msingi",
        detailsAction__primary: "Utafiti wa kamili",
        detailsAction__unverified: "Thibitisha",
        primaryButton: "Ongeza anwani ya barua pepe",
        title: "Anwani za barua pepe",
      },
      enterpriseAccountsSection: {
        primaryButton: "Kuunganisha akaunti",
        title: "Akaunti ya Kimataifa",
      },
      headerTitle__account: "maelezo ya profile",
      headerTitle__security: "Usalama",
      mfaSection: {
        backupCodes: {
          actionLabel__regenerate: "Kutoa kwa",
          headerTitle: "Misimbo ya akiba",
          subtitle__regenerate:
            "Kupata kitabu cha nyekundu cha codes ya salama. codes za salama za awali zitakachukuliwa na hazitakuwa na matumizi.",
          title__regenerate: "Kodi ya backup ya kurejesha",
        },
        phoneCode: {
          actionLabel__setDefault: "Kutoa kama default",
          destructiveActionLabel: "Ondoa",
        },
        primaryButton: "Ongeza uthibitishaji wa hatua mbili",
        title: "Uthibitishaji wa hatua mbili",
        totp: {
          destructiveActionTitle: "Ondoa",
          headerTitle: "Maombi ya Usalama",
        },
      },
      passkeysSection: {
        menuAction__destructive: "Ondoa",
        menuAction__rename: "Msimamo wa",
        primaryButton: "Kuongeza Passkey",
        title: "Mwisho wa",
      },
      passwordSection: {
        primaryButton__setPassword: "Utawala wa password",
        primaryButton__updatePassword: "Badilisha nenosiri",
        title: "Nenosiri",
      },
      phoneNumbersSection: {
        destructiveAction: "Kupata idadi ya simu",
        detailsAction__nonPrimary: "Kutoa kama msingi",
        detailsAction__primary: "Utafiti wa kamili",
        detailsAction__unverified: "Utafiti wa simu",
        primaryButton: "Kuongeza idadi ya simu",
        title: "Idadi ya simu",
      },
      profileSection: {
        primaryButton: "Utafiti wa Profili",
        title: "Wasifu",
      },
      usernameSection: {
        primaryButton__setUsername: "Msimamo wa mtumiaji",
        primaryButton__updateUsername: "Msimbo wa mtumiaji",
        title: "Jina la mtumiaji",
      },
      web3WalletsSection: {
        destructiveAction: "Kupata mapato ya",
        detailsAction__nonPrimary: "Kutoa kama msingi",
        primaryButton: "Kuunganisha malipo ya",
        title: "Web3 ya mapato",
        web3SelectSolanaWalletScreen: {
          subtitle: "Tumia chaguo la Solana ili kuunganisha akaunti yako.",
          title: "Kuongeza fedha ya Solana",
        },
      },
    },
    usernamePage: {
      successMessage: "Jina lako la mtumiaji imepungua.",
      title__set: "Msimamo wa mtumiaji",
      title__update: "Msimbo wa mtumiaji",
    },
    web3WalletPage: {
      removeResource: {
        messageLine1: "{{identifier}} itakuwa kuondolewa kutoka akaunti hii.",
        messageLine2:
          "Usiwezi tena kuingia kwa kutumia mtandao huu wa 3 kasinon.",
        successMessage: "{{web3Wallet}} imechukuliwa kutoka akaunti yako.",
        title: "Kuondoa Web3 ya malipo",
      },
      subtitle__availableWallets:
        "Kuzuia Web3 kasinon ili kuunganisha akaunti yako.",
      subtitle__unavailableWallets: "Hakuna faili za Web3 zilizopo.",
      successMessage: "Kodi ya fedha imeongezwa kwenye akaunti yako.",
      title: "Kuongeza Web3 malipo",
      web3WalletButtonsBlockButton: "{{provider|titleize}}",
    },
  },
  waitlist: {
    start: {
      actionLink: "Ingia",
      actionText: "Je, tayari kuna upatikanaji?",
      formButton: "Kuingia kwenye orodha ya kuangalia",
      subtitle:
        "Kutoa anwani yako ya barua pepe na tutakuta kujua wakati mahali yako ni tayari",
      title: "Kuingia kwenye orodha ya kuangalia",
    },
    success: {
      message: "Utahitaji kurejesha kwa muda mfupi...",
      subtitle: "Tunaweza kuwasiliana wakati mahali yako ni tayari",
      title: "Shukrani kwa kuingia kwenye orodha ya kuangalia!",
    },
  },
  web3SolanaWalletButtons: {
    connect: "Kuunganisha na {{walletName}}",
    continue: "kuendelea na {{walletName}}",
    noneAvailable:
      'Hakuna Solana Web3 wallets ilijulikana. tafadhali kurusha Web3 inayotumiwa {{ solanaWalletsLink || link("wallet extension") }}.',
  },
};
