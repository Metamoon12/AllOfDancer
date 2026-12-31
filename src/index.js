export default {
  async fetch(request, env) {

    const url = new URL(request.url);


    /* =========================
       DANCERS API
    ========================= */

    if (url.pathname === "/api/dancers") {

      try {

        /* DANCER LIST */

        if (request.method === "GET") {

          const { results } =
            await env.DB
              .prepare(
                "SELECT * FROM dancers ORDER BY id DESC"
              )
              .all();

          return Response.json(results);

        }


        /* DANCER REGISTER */

        if (request.method === "POST") {

          const data = await request.json();

          const stageName = String(data.stage_name || "").trim();

          if (!stageName) {

            return Response.json({
              success: false,
              error: "활동명을 입력해주세요."
            }, {
              status: 400
            });

          }


          /* SLUG GENERATION */

          let baseSlug = stageName
            .toLowerCase()
            .normalize("NFKC")
            .replace(/\s+/g, "-")
            .replace(/[^\p{L}\p{N}-]/gu, "")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");

          if (!baseSlug) {
            baseSlug = "dancer";
          }


          /* SAME NAME CHECK */

          const { results: sameNameDancers } =
            await env.DB
              .prepare(`
                SELECT id
                FROM dancers
                WHERE LOWER(TRIM(stage_name)) = LOWER(TRIM(?))
              `)
              .bind(stageName)
              .all();


          let suffix = sameNameDancers.length + 1;

          let slug = sameNameDancers.length === 0
            ? baseSlug
            : `${baseSlug}-${suffix}`;


          /* SLUG DUPLICATE CHECK */

          while (true) {

            const existingSlug =
              await env.DB
                .prepare(`
                  SELECT id
                  FROM dancers
                  WHERE slug = ?
                  LIMIT 1
                `)
                .bind(slug)
                .first();

            if (!existingSlug) break;

            slug = `${baseSlug}-${++suffix}`;

          }


          /* DATABASE INSERT */

          const result =
            await env.DB
              .prepare(`
                INSERT INTO dancers
                (
                  name,
                  stage_name,
                  slug,
                  age,
                  available_region,
                  residence,
                  main_genre,
                  sub_genre,
                  sns,
                  career,
                  introduction,
                  profile_image,
                  reference_video
                )
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `)
              .bind(
                data.name,
                stageName,
                slug,
                data.age || null,
                data.available_region,
                data.residence,
                data.main_genre,
                data.sub_genre,
                data.sns,
                data.career,
                data.introduction,
                data.profile_image,
                data.reference_video
              )
              .run();


          return Response.json({

            success: true,

            id: result.meta.last_row_id,

            slug: slug

          });

        }


        return new Response("Method Not Allowed", {
          status: 405
        });


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       DANCER DETAIL API
    ========================= */

    const dancerMatch =
      url.pathname.match(/^\/api\/dancers\/([^/]+)$/);


    if (dancerMatch) {

      try {

        if (request.method !== "GET") {

          return new Response("Method Not Allowed", {
            status: 405
          });

        }


        const identifier =
          decodeURIComponent(dancerMatch[1]);

        let dancer;


        /* 기존 숫자 ID 조회 */

        if (/^\d+$/.test(identifier)) {

          dancer =
            await env.DB
              .prepare(`
                SELECT *
                FROM dancers
                WHERE id = ?
              `)
              .bind(Number(identifier))
              .first();

        }


        /* 활동명 SLUG 조회 */

        else {

          dancer =
            await env.DB
              .prepare(`
                SELECT *
                FROM dancers
                WHERE slug = ?
              `)
              .bind(identifier)
              .first();

        }


        if (!dancer) {

          return Response.json({

            success: false,

            error: "댄서 프로필을 찾을 수 없습니다."

          }, {
            status: 404
          });

        }


        return Response.json(dancer);


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       PROJECTS API
    ========================= */

    if (url.pathname === "/api/projects") {

      try {

        /* PROJECT LIST */

        if (request.method === "GET") {

          const { results } =
            await env.DB
              .prepare(`
                SELECT *
                FROM projects
                ORDER BY id DESC
              `)
              .all();

          return Response.json(results);

        }


        /* PROJECT REGISTER */

        if (request.method === "POST") {

          const data = await request.json();

          const requiredFields = [
            "title",
            "category",
            "description",
            "detail",
            "target",
            "region",
            "deadline"
          ];


          for (const field of requiredFields) {

            if (
              typeof data[field] !== "string" ||
              !data[field].trim()
            ) {

              return Response.json({

                success: false,

                error: `${field} 항목을 입력해주세요.`

              }, {
                status: 400
              });

            }

          }


          /* RECRUIT COUNT */

          const recruitCount =
            data.recruit_count
              ? Number(data.recruit_count)
              : null;


          if (
            recruitCount !== null &&
            (!Number.isInteger(recruitCount) || recruitCount < 1)
          ) {

            return Response.json({

              success: false,

              error: "모집 인원을 올바르게 입력해주세요."

            }, {
              status: 400
            });

          }


          /* DATE VALIDATION */

          const datePattern = /^\d{4}-\d{2}-\d{2}$/;

          if (!datePattern.test(data.deadline)) {

            return Response.json({

              success: false,

              error: "모집 마감일을 확인해주세요."

            }, {
              status: 400
            });

          }


          /* DATABASE INSERT */

          const result =
            await env.DB
              .prepare(`
                INSERT INTO projects
                (
                  title,
                  category,
                  description,
                  detail,
                  recruit_count,
                  target,
                  region,
                  deadline,
                  project_date,
                  contact,
                  reference_url
                )

                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
              `)
              .bind(

                data.title.trim(),

                data.category.trim(),

                data.description.trim(),

                data.detail.trim(),

                recruitCount,

                data.target.trim(),

                data.region.trim(),

                data.deadline,

                data.project_date || null,

                data.contact || null,

                data.reference_url || null

              )
              .run();


          return Response.json({

            success: true,

            id: result.meta.last_row_id,

            message: "프로젝트가 등록되었습니다."

          }, {
            status: 201
          });

        }


        return new Response("Method Not Allowed", {
          status: 405
        });


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }


    /* =========================
       PROJECT DETAIL API
    ========================= */

    const projectMatch =
      url.pathname.match(/^\/api\/projects\/(\d+)$/);


    if (projectMatch) {

      try {

        if (request.method !== "GET") {

          return new Response("Method Not Allowed", {
            status: 405
          });

        }


        const projectId = Number(projectMatch[1]);


        const project =
          await env.DB
            .prepare(`
              SELECT *
              FROM projects
              WHERE id = ?
            `)
            .bind(projectId)
            .first();


        if (!project) {

          return Response.json({

            success: false,

            error: "프로젝트를 찾을 수 없습니다."

          }, {
            status: 404
          });

        }


        return Response.json(project);


      } catch (error) {

        return Response.json({

          success: false,

          error: error.message

        }, {
          status: 500
        });

      }

    }

/* =========================
   AUTH SIGNUP API
========================= */

if (url.pathname === "/api/auth/signup") {

  if (request.method !== "POST") {

    return new Response("Method Not Allowed", {
      status: 405
    });

  }

  try {

    const data = await request.json();

    if (!data || typeof data !== "object" || Array.isArray(data)) {

      return Response.json({
        success: false,
        error: "잘못된 요청입니다."
      }, {
        status: 400
      });

    }


    /* =========================
       MEMBER TYPE
    ========================= */

    const memberTypeMap = {
      general: "general",
      dancer: "dancer",
      recruiter: "project_owner"
    };

    const memberType = memberTypeMap[data.member_type];


    if (!memberType) {

      return Response.json({
        success: false,
        error: "회원 유형을 확인해주세요."
      }, {
        status: 400
      });

    }


    /* =========================
       BASIC VALIDATION
    ========================= */

    const email = String(data.email || "").trim().toLowerCase();

    const password = data.password;

    if (
      email.length > 254 ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {

      return Response.json({
        success: false,
        error: "올바른 이메일 주소를 입력해주세요."
      }, {
        status: 400
      });

    }


    if (
      typeof password !== "string" ||
      [...password].length < 8 ||
      [...password].length > 128
    ) {

      return Response.json({
        success: false,
        error: "비밀번호는 8자 이상 128자 이하로 입력해주세요."
      }, {
        status: 400
      });

    }


    /* =========================
       PROFILE INFORMATION
    ========================= */

    const getText = value =>
      typeof value === "string" ? value.trim() : "";


    let name = "";

    let nickname = null;

    let stageName = null;

    let activityType = null;

    let mainGenre = null;

    let region = null;

    let phone = null;

    let organization = null;

    let organizationType = null;


    /* GENERAL */

    if (memberType === "general") {

      name = getText(data.name);

      nickname = getText(data.nickname);

      if (!name || !nickname) {

        return Response.json({
          success: false,
          error: "이름과 닉네임을 입력해주세요."
        }, {
          status: 400
        });

      }

    }


    /* DANCER */

    else if (memberType === "dancer") {

      name = getText(data.realName);

      stageName = getText(data.stageName);

      activityType = getText(data.activityType);

      mainGenre = getText(data.mainGenre);

      region = getText(data.region);

      phone = getText(data.phone);


      if (
        !name ||
        !stageName ||
        !activityType ||
        !mainGenre ||
        !region ||
        !phone
      ) {

        return Response.json({
          success: false,
          error: "댄서 회원 정보를 모두 입력해주세요."
        }, {
          status: 400
        });

      }

    }


    /* PROJECT OWNER */

    else if (memberType === "project_owner") {

      organization = getText(data.organization);

      name = getText(data.manager);

      organizationType = getText(data.organizationType);

      phone = getText(data.phone);


      if (
        !organization ||
        !name ||
        !organizationType ||
        !phone
      ) {

        return Response.json({
          success: false,
          error: "프로젝트 모집자 정보를 모두 입력해주세요."
        }, {
          status: 400
        });

      }

    }


    /* FIELD LENGTH CHECK */

    if (
      name.length > 100 ||
      (nickname && nickname.length > 100) ||
      (stageName && stageName.length > 100) ||
      (region && region.length > 150) ||
      (phone && phone.length > 30) ||
      (organization && organization.length > 150)
    ) {

      return Response.json({
        success: false,
        error: "입력 가능한 글자 수를 초과했습니다."
      }, {
        status: 400
      });

    }


    /* =========================
       EMAIL DUPLICATE CHECK
    ========================= */

    const existingUser =
      await env.DB
        .prepare(`
          SELECT id
          FROM users
          WHERE email = ?
          LIMIT 1
        `)
        .bind(email)
        .first();


    if (existingUser) {

      return Response.json({
        success: false,
        error: "이미 가입된 이메일입니다."
      }, {
        status: 409
      });

    }


    /* =========================
       PASSWORD HASH
       PBKDF2 + SHA-256
    ========================= */

    const salt = crypto.getRandomValues(
      new Uint8Array(16)
    );


    const passwordKey =
      await crypto.subtle.importKey(
        "raw",
        new TextEncoder().encode(password),
        "PBKDF2",
        false,
        ["deriveBits"]
      );


    const derivedBits =
      await crypto.subtle.deriveBits(
        {
          name: "PBKDF2",
          salt: salt,
          iterations: 600000,
          hash: "SHA-256"
        },
        passwordKey,
        256
      );


    const toBase64 = bytes =>
      btoa(
        String.fromCharCode(...bytes)
      );


    const passwordHash =
      "pbkdf2_sha256$600000$" +
      toBase64(salt) +
      "$" +
      toBase64(new Uint8Array(derivedBits));


    /* =========================
       DATABASE INSERT
    ========================= */

    const results = await env.DB.batch([

      /* USER ACCOUNT */

      env.DB
        .prepare(`
          INSERT INTO users
          (
            email,
            password_hash,
            name,
            member_type
          )
          VALUES (?, ?, ?, ?)
        `)
        .bind(
          email,
          passwordHash,
          name,
          memberType
        ),


      /* USER PROFILE */

      env.DB
        .prepare(`
          INSERT INTO user_profiles
          (
            user_id,
            nickname,
            stage_name,
            activity_type,
            main_genre,
            available_region,
            phone,
            organization,
            organization_type
          )

          SELECT
            id,
            ?, ?, ?, ?, ?, ?, ?, ?

          FROM users
          WHERE email = ?
        `)
        .bind(
          nickname,
          stageName,
          activityType,
          mainGenre,
          region,
          phone,
          organization,
          organizationType,
          email
        )

    ]);


    /* =========================
       SUCCESS
    ========================= */

    return Response.json({

      success: true,

      message: "회원가입이 완료되었습니다.",

      user_id: results[0]?.meta?.last_row_id

    }, {
      status: 201
    });


  } catch (error) {

    const errorMessage = String(error?.message || "");

    if (
      errorMessage.includes("UNIQUE constraint failed") &&
      errorMessage.includes("users.email")
    ) {

      return Response.json({
        success: false,
        error: "이미 가입된 이메일입니다."
      }, {
        status: 409
      });

    }

   console.error("SIGNUP ERROR MESSAGE:", error?.message || String(error));
   console.error("SIGNUP ERROR STACK:", error?.stack || "NO STACK");
    
    return Response.json({

      success: false,

      error: "회원가입 처리 중 오류가 발생했습니다."

    }, {
      status: 500
    });

  }

}
    
    /* =========================
       WEBSITE
    ========================= */

    return env.ASSETS.fetch(request);

  }
};
