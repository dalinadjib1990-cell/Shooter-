import type { CharacterInfo, ClipItem } from '../types';

export interface UnityExportFile {
  id: string;
  filename: string;
  label: string;
  language: 'csharp' | 'json' | 'markdown';
  code: string;
}

export function generateUnityExportPack(character: CharacterInfo, clips: ClipItem[]): UnityExportFile[] {
  const boneMapJson = JSON.stringify(
    {
      project: 'Shooter 3D',
      character: character.name,
      format: character.format,
      antiDistortionSettings: {
        preserveProportions: true,
        uniformScaleFactor: character.scaleFactorApplied,
        unityAnimationType: 'Humanoid',
        avatarDefinition: 'CreateFromThisModel',
        stripNonHipTranslation: true,
        lockScaleTracks: true,
      },
      mappedBones: character.mappedBones,
      animationClips: clips.map((c) => ({
        name: c.name,
        slot: c.slot,
        durationSeconds: c.duration,
        source: c.source,
      })),
    },
    null,
    2,
  );

  const playerControllerCs = `// Shooter3DPlayerController.cs
// جاهز لمحرك Unity (Input System أو Legacy Input) — تحكم سلس دون تشويه لشخصية ${character.name}
using UnityEngine;

[RequireComponent(typeof(CharacterController))]
public class Shooter3DPlayerController : MonoBehaviour
{
    [Header("Movement Settings")]
    public float walkSpeed = 4.6f;
    public float runSpeed = 8.4f;
    public float rotationSmoothTime = 0.08f;
    public float jumpHeight = 1.65f;
    public float gravity = -20.0f;

    [Header("References")]
    public Transform cameraTransform;
    public Animator animator;
    public Shooter3DWeaponVFX weaponVFX;

    [Header("Animator Parameters")]
    public string speedParam = "Speed";
    public string groundedParam = "IsGrounded";
    public string jumpTrigger = "Jump";
    public string shootTrigger = "Shoot";
    public string meleeTrigger = "Melee";

    private CharacterController _controller;
    private float _verticalVelocity;
    private float _turnSmoothVelocity;
    private float _currentSpeed;

    private void Awake()
    {
        _controller = GetComponent<CharacterController>();
        if (animator == null) animator = GetComponentInChildren<Animator>();
        if (cameraTransform == null && Camera.main != null) cameraTransform = Camera.main.transform;

        // ضمان عدم تشويه أبعاد الجسم عند التشغيل
        animator.applyRootMotion = false;
        transform.localScale = Vector3.one;
    }

    private void Update()
    {
        HandleMovement();
        HandleCombatActions();
    }

    private void HandleMovement()
    {
        float h = Input.GetAxisRaw("Horizontal");
        float v = Input.GetAxisRaw("Vertical");
        Vector3 inputDir = new Vector3(h, 0f, v).normalized;

        bool isRunning = Input.GetKey(KeyCode.LeftShift);
        float targetSpeed = inputDir.magnitude >= 0.1f ? (isRunning ? runSpeed : walkSpeed) : 0f;
        _currentSpeed = Mathf.Lerp(_currentSpeed, targetSpeed, Time.deltaTime * 11f);

        Vector3 moveDir = Vector3.zero;
        if (inputDir.magnitude >= 0.1f && cameraTransform != null)
        {
            float targetAngle = Mathf.Atan2(inputDir.x, inputDir.z) * Mathf.Rad2Deg + cameraTransform.eulerAngles.y;
            float smoothAngle = Mathf.SmoothDampAngle(transform.eulerAngles.y, targetAngle, ref _turnSmoothVelocity, rotationSmoothTime);
            transform.rotation = Quaternion.Euler(0f, smoothAngle, 0f);
            moveDir = Quaternion.Euler(0f, targetAngle, 0f) * Vector3.forward;
        }

        if (_controller.isGrounded && _verticalVelocity < 0f)
            _verticalVelocity = -2f;

        if (Input.GetButtonDown("Jump") && _controller.isGrounded)
        {
            _verticalVelocity = Mathf.Sqrt(jumpHeight * -2f * gravity);
            if (animator != null) animator.SetTrigger(jumpTrigger);
        }

        _verticalVelocity += gravity * Time.deltaTime;
        Vector3 velocity = moveDir * _currentSpeed + Vector3.up * _verticalVelocity;
        _controller.Move(velocity * Time.deltaTime);

        if (animator != null)
        {
            animator.SetFloat(speedParam, _currentSpeed / runSpeed, 0.08f, Time.deltaTime);
            animator.SetBool(groundedParam, _controller.isGrounded);
        }
    }

    private void HandleCombatActions()
    {
        if (Input.GetMouseButton(0) && weaponVFX != null && weaponVFX.TryFire())
        {
            if (animator != null) animator.SetTrigger(shootTrigger);
        }

        if (Input.GetKeyDown(KeyCode.E))
        {
            if (animator != null) animator.SetTrigger(meleeTrigger);
            if (weaponVFX != null) weaponVFX.TriggerMeleeSlash();
        }

        if (Input.GetKeyDown(KeyCode.R) && weaponVFX != null)
        {
            weaponVFX.StartReload();
        }
    }
}
`;

  const weaponVfxCs = `// Shooter3DWeaponVFX.cs
// نظام إطلاق نار ومؤثرات بصرية قوية (Muzzle Flash, Tracer, Sparks, Recoil, Audio)
using System.Collections;
using UnityEngine;

public class Shooter3DWeaponVFX : MonoBehaviour
{
    [Header("Weapon Stats")]
    public int maxAmmo = 30;
    public int currentAmmo = 30;
    public float fireRate = 0.12f;
    public float range = 65f;
    public float damage = 25f;
    public float reloadTime = 1.1f;

    [Header("VFX & Audio")]
    public Transform muzzlePoint;
    public ParticleSystem muzzleFlashParticles;
    public Light muzzleLight;
    public TrailRenderer tracerPrefab;
    public ParticleSystem impactSparksPrefab;
    public ParticleSystem meleeSlashPrefab;
    public AudioSource audioSource;
    public AudioClip shootClip;
    public AudioClip meleeClip;
    public AudioClip reloadClip;

    private float _nextFireTime;
    private bool _isReloading;

    public bool TryFire()
    {
        if (_isReloading || Time.time < _nextFireTime) return false;
        if (currentAmmo <= 0)
        {
            StartReload();
            return false;
        }

        _nextFireTime = Time.time + fireRate;
        currentAmmo--;

        if (muzzleFlashParticles != null) muzzleFlashParticles.Play();
        if (audioSource != null && shootClip != null) audioSource.PlayOneShot(shootClip);
        if (muzzleLight != null) StartCoroutine(FlashLightCoroutine());

        Ray ray = new Ray(muzzlePoint != null ? muzzlePoint.position : transform.position + Vector3.up * 1.4f, transform.forward);
        Vector3 hitPoint = ray.GetPoint(range);

        if (Physics.Raycast(ray, out RaycastHit hit, range))
        {
            hitPoint = hit.point;
            if (impactSparksPrefab != null)
            {
                ParticleSystem sparks = Instantiate(impactSparksPrefab, hit.point, Quaternion.LookRotation(hit.normal));
                Destroy(sparks.gameObject, 1.0f);
            }
        }

        if (tracerPrefab != null && muzzlePoint != null)
        {
            StartCoroutine(SpawnTracer(muzzlePoint.position, hitPoint));
        }

        return true;
    }

    public void TriggerMeleeSlash()
    {
        if (meleeSlashPrefab != null) meleeSlashPrefab.Play();
        if (audioSource != null && meleeClip != null) audioSource.PlayOneShot(meleeClip);
    }

    public void StartReload()
    {
        if (_isReloading || currentAmmo == maxAmmo) return;
        StartCoroutine(ReloadCoroutine());
    }

    private IEnumerator ReloadCoroutine()
    {
        _isReloading = true;
        if (audioSource != null && reloadClip != null) audioSource.PlayOneShot(reloadClip);
        yield return new WaitForSeconds(reloadTime);
        currentAmmo = maxAmmo;
        _isReloading = false;
    }

    private IEnumerator FlashLightCoroutine()
    {
        muzzleLight.enabled = true;
        yield return new WaitForSeconds(0.055f);
        muzzleLight.enabled = false;
    }

    private IEnumerator SpawnTracer(Vector3 start, Vector3 end)
    {
        TrailRenderer tracer = Instantiate(tracerPrefab, start, Quaternion.identity);
        float t = 0f;
        float duration = Vector3.Distance(start, end) / 90f;
        while (t < duration)
        {
            t += Time.deltaTime;
            tracer.transform.position = Vector3.Lerp(start, end, t / Mathf.Max(0.001f, duration));
            yield return null;
        }
        tracer.transform.position = end;
        Destroy(tracer.gameObject, tracer.time);
    }
}
`;

  const editorSetupCs = `// Shooter3DAnimatorSetup.cs (ضعه داخل مجلد Assets/Editor)
// يضبط الشخصية والحركات تلقائياً بنظام Humanoid لمنع أي تشوه في الجسم عند استيراد FBX
#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.Animations;
using UnityEngine;

public static class Shooter3DAnimatorSetup
{
    [MenuItem("Shooter 3D/Auto Configure Selected FBX As Humanoid")]
    public static void ConfigureSelectedAsHumanoid()
    {
        foreach (Object obj in Selection.objects)
        {
            string path = AssetDatabase.GetAssetPath(obj);
            ModelImporter importer = AssetImporter.GetAtPath(path) as ModelImporter;
            if (importer == null) continue;

            // تفعيل Humanoid Retargeting لمنع تشوه نسب الجسم عند مشاركة الحركات
            importer.animationType = ModelImporterAnimationType.Human;
            importer.avatarSetup = ModelImporterAvatarSetup.CreateFromThisModel;
            importer.globalScale = 1.0f;
            importer.useFileScale = true;
            importer.importBlendShapes = true;
            importer.SaveAndReimport();
            Debug.Log($"[Shooter 3D] تم إعداد {path} كـ Humanoid بنجاح بدون تشوه.");
        }
    }

    [MenuItem("Shooter 3D/Create Starter Animator Controller")]
    public static void CreateController()
    {
        string savePath = "Assets/Shooter3D_Animator.controller";
        AnimatorController ctrl = AnimatorController.CreateAnimatorControllerAtPath(savePath);
        ctrl.AddParameter("Speed", AnimatorControllerParameterType.Float);
        ctrl.AddParameter("IsGrounded", AnimatorControllerParameterType.Bool);
        ctrl.AddParameter("Jump", AnimatorControllerParameterType.Trigger);
        ctrl.AddParameter("Shoot", AnimatorControllerParameterType.Trigger);
        ctrl.AddParameter("Melee", AnimatorControllerParameterType.Trigger);

        // طبقة علوية مستقلة لإطلاق النار أثناء المشي أو الجري
        ctrl.AddLayer("UpperBody_Combat");
        AssetDatabase.SaveAssets();
        Selection.activeObject = ctrl;
        Debug.Log("[Shooter 3D] تم إنشاء Animator Controller جاهز للاستخدام.");
    }
}
#endif
`;

  const guideMd = `# دليل تشغيل Shooter 3D في محرك Unity بدون تشوه للشخصية

## 1. إعداد الشخصية (${character.name})
1. اسحب ملف الشخصية (FBX أو GLB) إلى مجلد \`Assets/Characters/\`.
2. حدده في Project ثم اضغط من القائمة العلوية: **Shooter 3D -> Auto Configure Selected FBX As Humanoid**.
3. هذا الخيار يفعّل **Humanoid Avatar** ويمنع أي شدّ أو تشوه في الأذرع والأرجل مهما اختلف حجم الجسم الأصلي عن ملفات الحركات.

## 2. تكييف الحركات (مشي، جري، إطلاق نار، قتال)
1. استورد حركات Mixamo بصيغة \`FBX for Unity\` واجعل **Animation Type = Humanoid** و **Avatar Definition = Copy From Other Avatar** (أو Create From This Model).
2. فعّل خيار **Bake Into Pose** على Rotation / Position (Y) للحركات الثابتة حتى لا تنجرف الشخصية بعيداً عن مركزها.
3. استخدم \`Shooter3D_Animator.controller\` واضبط Blend Tree يربط \`Speed\` من \`0\` (Idle) إلى \`0.5\` (Walk) إلى \`1.0\` (Run).

## 3. تفعيل التحكم والمؤثرات البصرية
1. أضف المكونين \`CharacterController\` و \`Shooter3DPlayerController.cs\` على الشخصية.
2. أضف \`Shooter3DWeaponVFX.cs\` واربط نقطة \`MuzzlePoint\` في فوهة السلاح مع ParticleSystem وميض الإطلاق و Light سريع و TrailRenderer للرصاص.
3. تم تسجيل **${character.mappedBones.length}** عظمة بشرية متوافقة في ملف \`Shooter3D_BoneMap.json\`.
`;

  const combatCs = `// DesertWarriorCombat.cs
// نظام القتال والكومبو لـ محارب الصحراء (Hitboxes + منع التكرار في الضربة الواحدة + Block/Counter)
using System.Collections.Generic;
using UnityEngine;

public enum WeaponClass { Unarmed, Firearm, Melee }

public class DesertWarriorCombat : MonoBehaviour
{
    public Animator animator;
    public WeaponClass currentWeapon = WeaponClass.Unarmed;
    public GameObject rifleObject;
    public GameObject bladeObject;
    public Transform hitOrigin;
    public float meleeRadius = 1.6f;
    public LayerMask enemyMask;

    private int _comboStep;
    private float _comboWindowTimer;
    private float _counterWindowTimer;
    private bool _hitboxActive;
    private int _activeDamage;
    private readonly HashSet<int> _hitTargets = new HashSet<int>();

    private void Update()
    {
        if (_comboWindowTimer > 0f)
        {
            _comboWindowTimer -= Time.deltaTime;
            if (_comboWindowTimer <= 0f) _comboStep = 0;
        }
        if (_counterWindowTimer > 0f) _counterWindowTimer -= Time.deltaTime;

        if (_hitboxActive && hitOrigin != null)
        {
            Collider[] hits = Physics.OverlapSphere(hitOrigin.position, meleeRadius, enemyMask);
            foreach (var col in hits)
            {
                int id = col.gameObject.GetInstanceID();
                if (_hitTargets.Contains(id)) continue; // منع احتساب الضربة مرتين
                _hitTargets.Add(id);
                col.SendMessage("TakeDamage", _activeDamage, SendMessageOptions.DontRequireReceiver);
            }
        }
    }

    public void SwitchWeapon(WeaponClass next)
    {
        currentWeapon = next;
        if (rifleObject != null) rifleObject.SetActive(next == WeaponClass.Firearm);
        if (bladeObject != null) bladeObject.SetActive(next == WeaponClass.Melee);
        if (animator != null) animator.SetInteger("WeaponClass", (int)next);
    }

    public void TriggerCombo()
    {
        if (_comboWindowTimer <= 0f) _comboStep = 0;
        _comboStep = (_comboStep % 4) + 1;
        _comboWindowTimer = 1.35f;
        // Combo 1: JabCross | Combo 2: Elbow | Combo 3: Chapa-Giratoria | Finisher: BreakdanceEnding1
        int dmg = _comboStep == 1 ? 18 : _comboStep == 2 ? 26 : _comboStep == 3 ? 38 : 54;
        _activeDamage = dmg;
        if (animator != null) animator.SetInteger("ComboStep", _comboStep);
        if (animator != null) animator.SetTrigger("ComboAttack");
    }

    public void SetBlocking(bool blocking)
    {
        if (animator != null) animator.SetBool("IsBlocking", blocking);
        if (blocking) _counterWindowTimer = 1.25f;
    }

    // استدعاء عبر Animation Events
    public void AnimEvent_EnableHitbox() { _hitTargets.Clear(); _hitboxActive = true; }
    public void AnimEvent_DisableHitbox() { _hitboxActive = false; }
}
`;

  const mobileInputCs = `// DesertWarriorMobileInput.cs
// أزرار اللمس الذكية حسب نوع السلاح + ملاحظات الأداء لأندرويد (OpenGL ES 2.0 / 3.0)
// - استخدم Compression: ASTC أو ETC2 على الخامات، حجم 1024x1024 كحد أقصى للهاتف.
// - قلّل عدد العظام إلى <= 40 عظمة (Max Bones/Vertex = 4).
// - فعّل GPU Skinning وحافظ على Meshopt/LOD للشخصية (< 35,000 مثلث).
using UnityEngine;

public class DesertWarriorMobileInput : MonoBehaviour
{
    public DesertWarriorCombat combat;
    public GameObject unarmedButtonsGroup;
    public GameObject firearmButtonsGroup;
    public GameObject meleeButtonsGroup;

    public void RefreshContextButtons()
    {
        if (combat == null) return;
        WeaponClass wc = combat.currentWeapon;
        if (unarmedButtonsGroup != null) unarmedButtonsGroup.SetActive(wc == WeaponClass.Unarmed);
        if (firearmButtonsGroup != null) firearmButtonsGroup.SetActive(wc == WeaponClass.Firearm);
        if (meleeButtonsGroup != null) meleeButtonsGroup.SetActive(wc == WeaponClass.Melee);
    }

    public void OnSwitchWeaponPressed()
    {
        if (combat == null) return;
        WeaponClass next = (WeaponClass)(((int)combat.currentWeapon + 1) % 3);
        combat.SwitchWeapon(next);
        RefreshContextButtons();
    }
}
`;

  return [
    {
      id: 'player_controller',
      filename: 'Shooter3DPlayerController.cs',
      label: 'تحكم اللاعب',
      language: 'csharp',
      code: playerControllerCs,
    },
    {
      id: 'desert_warrior_combat',
      filename: 'DesertWarriorCombat.cs',
      label: 'قتال وكومبو محارب الصحراء',
      language: 'csharp',
      code: combatCs,
    },
    {
      id: 'desert_warrior_mobile',
      filename: 'DesertWarriorMobileInput.cs',
      label: 'أزرار لمس الهاتف',
      language: 'csharp',
      code: mobileInputCs,
    },
    {
      id: 'weapon_vfx',
      filename: 'Shooter3DWeaponVFX.cs',
      label: 'السلاح والمؤثرات',
      language: 'csharp',
      code: weaponVfxCs,
    },
    {
      id: 'editor_setup',
      filename: 'Shooter3DAnimatorSetup.cs',
      label: 'إعداد Unity التلقائي',
      language: 'csharp',
      code: editorSetupCs,
    },
    {
      id: 'bone_map',
      filename: 'Shooter3D_BoneMap.json',
      label: 'خريطة العظام',
      language: 'json',
      code: boneMapJson,
    },
    {
      id: 'guide',
      filename: 'Shooter3D_SetupGuide_AR.md',
      label: 'دليل التركيب',
      language: 'markdown',
      code: guideMd,
    },
  ];
}
